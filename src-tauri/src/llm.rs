use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION, CONTENT_TYPE};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use tauri::{AppHandle, Emitter};

use tokio::sync::Notify;

use crate::config::{ApiProtocol, ModelConfig};

pub const STREAM_EVENT_NAME: &str = "llm-stream";

struct CancelToken {
    cancelled: AtomicBool,
    notify: Notify,
}

#[derive(Default)]
pub struct StreamRegistry {
    tokens: Mutex<HashMap<String, Arc<CancelToken>>>,
}

impl StreamRegistry {
    fn register(&self, request_id: &str) -> Arc<CancelToken> {
        let token = Arc::new(CancelToken {
            cancelled: AtomicBool::new(false),
            notify: Notify::new(),
        });
        let mut guard = self.tokens.lock().unwrap_or_else(|e| e.into_inner());
        guard.insert(request_id.to_string(), Arc::clone(&token));
        token
    }

    pub fn cancel(&self, request_id: &str) -> bool {
        let guard = self.tokens.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(token) = guard.get(request_id) {
            token.cancelled.store(true, Ordering::SeqCst);
            token.notify.notify_waiters();
            true
        } else {
            false
        }
    }

    pub fn remove(&self, request_id: &str) {
        let mut guard = self.tokens.lock().unwrap_or_else(|e| e.into_inner());
        guard.remove(request_id);
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OptimizeRequest {
    pub request_id: String,
    pub model: ModelConfig,
    pub system_prompt: String,
    pub user_wrapper: String,
    pub raw_prompt: String,
    #[serde(default)]
    pub current_output: Option<String>,
    #[serde(default)]
    pub iteration_instruction: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamEventPayload {
    pub request_id: String,
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cancelled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub elapsed_ms: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TestConnectionResult {
    pub ok: bool,
    pub latency_ms: u64,
    pub message: String,
}

#[derive(Debug, Default, PartialEq, Eq)]
struct ParsedSseChunk {
    delta: String,
    reasoning: String,
    done: bool,
}

fn build_http_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    let clamped = timeout_secs.clamp(10, 600);
    reqwest::Client::builder()
        .timeout(Duration::from_secs(clamped))
        .connect_timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("初始化 HTTP 客户端失败: {e}"))
}

pub fn normalize_base_url(protocol: &ApiProtocol, raw: &str) -> String {
    let trimmed = raw.trim().trim_end_matches('/');
    match protocol {
        ApiProtocol::Openai => {
            if trimmed.is_empty() {
                "https://api.openai.com/v1".to_string()
            } else {
                trimmed.to_string()
            }
        }
        ApiProtocol::Anthropic => {
            if trimmed.is_empty() {
                "https://api.anthropic.com".to_string()
            } else {
                trimmed
                    .strip_suffix("/v1")
                    .unwrap_or(trimmed)
                    .to_string()
            }
        }
        ApiProtocol::Gemini => {
            if trimmed.is_empty() {
                "https://generativelanguage.googleapis.com".to_string()
            } else {
                trimmed.to_string()
            }
        }
    }
}

fn openai_endpoint(base_url: &str, suffix: &str) -> String {
    let base = normalize_base_url(&ApiProtocol::Openai, base_url);
    if base.ends_with("/chat/completions") && suffix == "/chat/completions" {
        return base;
    }
    if base.ends_with("/v1/chat/completions") && suffix == "/models" {
        return format!("{}/models", base.trim_end_matches("/chat/completions"));
    }
    if base.ends_with("/chat/completions") && suffix == "/models" {
        return format!("{}/models", base.trim_end_matches("/chat/completions"));
    }
    format!("{base}{suffix}")
}

fn gemini_base_versioned(base_url: &str) -> String {
    let base = normalize_base_url(&ApiProtocol::Gemini, base_url);
    if base.ends_with("/v1beta") || base.ends_with("/v1") {
        base
    } else {
        format!("{base}/v1beta")
    }
}

fn build_messages(req: &OptimizeRequest) -> (String, Vec<Value>) {
    let wrapped_initial = if req.user_wrapper.contains("{{prompt}}") {
        req.user_wrapper.replace("{{prompt}}", req.raw_prompt.trim())
    } else if req.user_wrapper.trim().is_empty() {
        req.raw_prompt.trim().to_string()
    } else {
        format!("{}\n\n{}", req.user_wrapper.trim(), req.raw_prompt.trim())
    };

    match (&req.current_output, &req.iteration_instruction) {
        (Some(current), Some(instruction))
            if !current.trim().is_empty() && !instruction.trim().is_empty() =>
        {
            let followup = format!(
                "请在保持上述原始需求核心目标的前提下，根据以下修改意见继续微调并直接输出调整后的完整提示词（不要附加解释）：\n\n{}",
                instruction.trim()
            );
            (
                req.system_prompt.clone(),
                vec![
                    json!({ "role": "user", "content": wrapped_initial }),
                    json!({ "role": "assistant", "content": current.trim() }),
                    json!({ "role": "user", "content": followup }),
                ],
            )
        }
        _ => (
            req.system_prompt.clone(),
            vec![json!({ "role": "user", "content": wrapped_initial })],
        ),
    }
}

fn merge_extra_params(body: &mut Map<String, Value>, extra: &Option<Value>) {
    if let Some(Value::Object(map)) = extra {
        for (k, v) in map {
            body.insert(k.clone(), v.clone());
        }
    }
}

fn build_chat_request(
    client: &reqwest::Client,
    model: &ModelConfig,
    system_prompt: &str,
    messages: &[Value],
    stream: bool,
) -> Result<reqwest::RequestBuilder, String> {
    let mut headers = HeaderMap::new();
    headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));

    match model.protocol {
        ApiProtocol::Openai => {
            if !model.api_key.trim().is_empty() {
                let auth_val = format!("Bearer {}", model.api_key.trim());
                headers.insert(
                    AUTHORIZATION,
                    HeaderValue::from_str(&auth_val)
                        .map_err(|_| "API Key 包含非法请求头字符".to_string())?,
                );
            }
            let mut full_messages = Vec::with_capacity(messages.len() + 1);
            if !system_prompt.trim().is_empty() {
                full_messages.push(json!({ "role": "system", "content": system_prompt }));
            }
            full_messages.extend_from_slice(messages);

            let mut body = Map::new();
            body.insert("model".into(), json!(model.model.trim()));
            body.insert("messages".into(), Value::Array(full_messages));
            body.insert("stream".into(), json!(stream));
            if let Some(temp) = model.temperature {
                body.insert("temperature".into(), json!(temp));
            }
            if let Some(top_p) = model.top_p {
                body.insert("top_p".into(), json!(top_p));
            }
            if let Some(max_t) = model.max_tokens {
                body.insert("max_tokens".into(), json!(max_t));
            }
            merge_extra_params(&mut body, &model.extra_params);

            let url = openai_endpoint(&model.base_url, "/chat/completions");
            Ok(client.post(url).headers(headers).json(&Value::Object(body)))
        }
        ApiProtocol::Anthropic => {
            let key = model.api_key.trim();
            if key.is_empty() {
                return Err("Anthropic 协议需要填写 API Key".to_string());
            }
            headers.insert(
                "x-api-key",
                HeaderValue::from_str(key).map_err(|_| "API Key 包含非法字符".to_string())?,
            );
            headers.insert("anthropic-version", HeaderValue::from_static("2023-06-01"));

            let mut body = Map::new();
            body.insert("model".into(), json!(model.model.trim()));
            body.insert("messages".into(), Value::Array(messages.to_vec()));
            body.insert("stream".into(), json!(stream));
            body.insert("max_tokens".into(), json!(model.max_tokens.unwrap_or(4096)));
            if !system_prompt.trim().is_empty() {
                body.insert("system".into(), json!(system_prompt));
            }
            if let Some(temp) = model.temperature {
                body.insert("temperature".into(), json!(temp));
            }
            if let Some(top_p) = model.top_p {
                body.insert("top_p".into(), json!(top_p));
            }
            merge_extra_params(&mut body, &model.extra_params);

            let base = normalize_base_url(&ApiProtocol::Anthropic, &model.base_url);
            let url = format!("{base}/v1/messages");
            Ok(client.post(url).headers(headers).json(&Value::Object(body)))
        }
        ApiProtocol::Gemini => {
            let key = model.api_key.trim();
            if key.is_empty() {
                return Err("Gemini 协议需要填写 API Key".to_string());
            }
            headers.insert(
                "x-goog-api-key",
                HeaderValue::from_str(key).map_err(|_| "API Key 包含非法字符".to_string())?,
            );

            let contents: Vec<Value> = messages
                .iter()
                .map(|m| {
                    let role = match m.get("role").and_then(|r| r.as_str()) {
                        Some("assistant") => "model",
                        _ => "user",
                    };
                    let text = m.get("content").and_then(|c| c.as_str()).unwrap_or("");
                    json!({
                        "role": role,
                        "parts": [{ "text": text }]
                    })
                })
                .collect();

            let mut gen_cfg = Map::new();
            if let Some(temp) = model.temperature {
                gen_cfg.insert("temperature".into(), json!(temp));
            }
            if let Some(top_p) = model.top_p {
                gen_cfg.insert("topP".into(), json!(top_p));
            }
            if let Some(max_t) = model.max_tokens {
                gen_cfg.insert("maxOutputTokens".into(), json!(max_t));
            }

            let mut body = Map::new();
            body.insert("contents".into(), Value::Array(contents));
            if !system_prompt.trim().is_empty() {
                body.insert(
                    "systemInstruction".into(),
                    json!({ "parts": [{ "text": system_prompt }] }),
                );
            }
            if !gen_cfg.is_empty() {
                body.insert("generationConfig".into(), Value::Object(gen_cfg));
            }
            merge_extra_params(&mut body, &model.extra_params);

            let base = gemini_base_versioned(&model.base_url);
            let model_name = model.model.trim().trim_start_matches("models/");
            let action = if stream {
                "streamGenerateContent?alt=sse"
            } else {
                "generateContent"
            };
            let url = format!("{base}/models/{model_name}:{action}");
            Ok(client.post(url).headers(headers).json(&Value::Object(body)))
        }
    }
}

fn parse_sse_data_line(protocol: &ApiProtocol, data_str: &str) -> ParsedSseChunk {
    let mut parsed = ParsedSseChunk::default();
    let payload = data_str.trim();
    if payload.is_empty() {
        return parsed;
    }
    if payload == "[DONE]" {
        parsed.done = true;
        return parsed;
    }

    let Ok(val) = serde_json::from_str::<Value>(payload) else {
        return parsed;
    };

    match protocol {
        ApiProtocol::Openai => {
            if let Some(choices) = val.get("choices").and_then(|c| c.as_array()) {
                for choice in choices {
                    if let Some(delta) = choice.get("delta") {
                        if let Some(r) = delta.get("reasoning_content").and_then(|x| x.as_str()) {
                            parsed.reasoning.push_str(r);
                        }
                        if let Some(c) = delta.get("content").and_then(|x| x.as_str()) {
                            parsed.delta.push_str(c);
                        } else if let Some(arr) = delta.get("content").and_then(|x| x.as_array()) {
                            for item in arr {
                                if let Some(t) = item.get("text").and_then(|x| x.as_str()) {
                                    parsed.delta.push_str(t);
                                }
                            }
                        }
                    }
                }
            }
        }
        ApiProtocol::Anthropic => {
            let kind = val.get("type").and_then(|t| t.as_str()).unwrap_or("");
            match kind {
                "content_block_delta" => {
                    if let Some(delta) = val.get("delta") {
                        let d_type = delta.get("type").and_then(|t| t.as_str()).unwrap_or("");
                        if d_type == "thinking_delta" {
                            if let Some(t) = delta.get("thinking").and_then(|x| x.as_str()) {
                                parsed.reasoning.push_str(t);
                            }
                        } else if let Some(t) = delta.get("text").and_then(|x| x.as_str()) {
                            parsed.delta.push_str(t);
                        }
                    }
                }
                "message_stop" => {
                    parsed.done = true;
                }
                _ => {}
            }
        }
        ApiProtocol::Gemini => {
            if let Some(candidates) = val.get("candidates").and_then(|c| c.as_array()) {
                for cand in candidates {
                    if let Some(parts) = cand
                        .get("content")
                        .and_then(|c| c.get("parts"))
                        .and_then(|p| p.as_array())
                    {
                        for part in parts {
                            if let Some(t) = part.get("text").and_then(|x| x.as_str()) {
                                let is_thought = part
                                    .get("thought")
                                    .and_then(|b| b.as_bool())
                                    .unwrap_or(false);
                                if is_thought {
                                    parsed.reasoning.push_str(t);
                                } else {
                                    parsed.delta.push_str(t);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    parsed
}

fn emit_stream_event(app: &AppHandle, payload: StreamEventPayload) {
    let _ = app.emit(STREAM_EVENT_NAME, payload);
}

fn drain_byte_lines(buffer: &mut Vec<u8>) -> Vec<String> {
    let mut lines = Vec::new();
    while let Some(pos) = buffer.iter().position(|&b| b == b'\n') {
        let mut line_bytes: Vec<u8> = buffer.drain(..=pos).collect();
        if line_bytes.ends_with(b"\n") {
            line_bytes.pop();
        }
        if line_bytes.ends_with(b"\r") {
            line_bytes.pop();
        }
        lines.push(String::from_utf8_lossy(&line_bytes).into_owned());
    }
    lines
}

pub async fn run_optimize_stream(
    app: AppHandle,
    registry: &StreamRegistry,
    req: OptimizeRequest,
) -> Result<(), String> {
    if req.model.model.trim().is_empty() {
        return Err("请先配置并选择一个有效模型".to_string());
    }
    if req.raw_prompt.trim().is_empty() {
        return Err("请输入需要优化的提示词".to_string());
    }

    let request_id = req.request_id.clone();
    let cancel_token = registry.register(&request_id);
    let started = Instant::now();

    let result: Result<bool, String> = async {
        let client = build_http_client(req.model.timeout_secs)?;
        let (sys, msgs) = build_messages(&req);
        let builder = build_chat_request(&client, &req.model, &sys, &msgs, true)?;

        if cancel_token.cancelled.load(Ordering::SeqCst) {
            return Ok(true);
        }

        let resp = tokio::select! {
            biased;
            _ = cancel_token.notify.notified() => return Ok(true),
            res = builder.send() => res.map_err(|e| format!("网络请求失败: {e}"))?,
        };

        let status = resp.status();
        if !status.is_success() {
            let err_body = resp.text().await.unwrap_or_default();
            let snippet: String = err_body.chars().take(400).collect();
            return Err(format!("HTTP {status}: {snippet}"));
        }

        let mut byte_stream = resp.bytes_stream();
        let mut line_buf: Vec<u8> = Vec::new();
        let mut cancelled = false;

        'stream_loop: loop {
            if cancel_token.cancelled.load(Ordering::SeqCst) {
                cancelled = true;
                break;
            }

            let next_item = tokio::select! {
                biased;
                _ = cancel_token.notify.notified() => {
                    cancelled = true;
                    break 'stream_loop;
                }
                item = byte_stream.next() => item,
            };

            let Some(chunk_res) = next_item else {
                break;
            };

            let chunk = chunk_res.map_err(|e| format!("读取流数据失败: {e}"))?;
            line_buf.extend_from_slice(&chunk);

            for line in drain_byte_lines(&mut line_buf) {
                if cancel_token.cancelled.load(Ordering::SeqCst) {
                    cancelled = true;
                    break 'stream_loop;
                }
                if let Some(data) = line.strip_prefix("data:") {
                    let parsed = parse_sse_data_line(&req.model.protocol, data);
                    if !parsed.reasoning.is_empty() {
                        emit_stream_event(
                            &app,
                            StreamEventPayload {
                                request_id: request_id.clone(),
                                kind: "reasoning".to_string(),
                                text: Some(parsed.reasoning),
                                error: None,
                                cancelled: None,
                                elapsed_ms: None,
                            },
                        );
                    }
                    if !parsed.delta.is_empty() {
                        emit_stream_event(
                            &app,
                            StreamEventPayload {
                                request_id: request_id.clone(),
                                kind: "delta".to_string(),
                                text: Some(parsed.delta),
                                error: None,
                                cancelled: None,
                                elapsed_ms: None,
                            },
                        );
                    }
                    if parsed.done {
                        break 'stream_loop;
                    }
                }
            }
        }

        if !cancelled && !line_buf.is_empty() {
            let tail = String::from_utf8_lossy(&line_buf).into_owned();
            for line in tail.lines() {
                if let Some(data) = line.strip_prefix("data:") {
                    let parsed = parse_sse_data_line(&req.model.protocol, data);
                    if !parsed.delta.is_empty() {
                        emit_stream_event(
                            &app,
                            StreamEventPayload {
                                request_id: request_id.clone(),
                                kind: "delta".to_string(),
                                text: Some(parsed.delta),
                                error: None,
                                cancelled: None,
                                elapsed_ms: None,
                            },
                        );
                    }
                }
            }
        }

        Ok(cancelled)
    }
    .await;

    registry.remove(&request_id);
    let elapsed_ms = started.elapsed().as_millis() as u64;

    match result {
        Ok(cancelled) => {
            emit_stream_event(
                &app,
                StreamEventPayload {
                    request_id,
                    kind: "done".to_string(),
                    text: None,
                    error: None,
                    cancelled: Some(cancelled),
                    elapsed_ms: Some(elapsed_ms),
                },
            );
            Ok(())
        }
        Err(err) => {
            emit_stream_event(
                &app,
                StreamEventPayload {
                    request_id,
                    kind: "error".to_string(),
                    text: None,
                    error: Some(err.clone()),
                    cancelled: None,
                    elapsed_ms: Some(elapsed_ms),
                },
            );
            Err(err)
        }
    }
}

pub async fn test_connection(model: ModelConfig) -> TestConnectionResult {
    let started = Instant::now();
    if model.model.trim().is_empty() {
        return TestConnectionResult {
            ok: false,
            latency_ms: 0,
            message: "请先填写模型 ID".to_string(),
        };
    }

    let mut test_model = model;
    test_model.max_tokens = Some(16);
    test_model.timeout_secs = test_model.timeout_secs.min(25).max(5);

    let client = match build_http_client(test_model.timeout_secs) {
        Ok(c) => c,
        Err(e) => {
            return TestConnectionResult {
                ok: false,
                latency_ms: started.elapsed().as_millis() as u64,
                message: e,
            };
        }
    };

    let msgs = vec![json!({ "role": "user", "content": "Reply with OK." })];
    let builder = match build_chat_request(&client, &test_model, "", &msgs, false) {
        Ok(b) => b,
        Err(e) => {
            return TestConnectionResult {
                ok: false,
                latency_ms: started.elapsed().as_millis() as u64,
                message: e,
            };
        }
    };

    match builder.send().await {
        Ok(resp) => {
            let latency_ms = started.elapsed().as_millis() as u64;
            let status = resp.status();
            if status.is_success() {
                TestConnectionResult {
                    ok: true,
                    latency_ms,
                    message: format!("连接成功 ({latency_ms} ms)"),
                }
            } else {
                let body = resp.text().await.unwrap_or_default();
                let snippet: String = body.chars().take(240).collect();
                TestConnectionResult {
                    ok: false,
                    latency_ms,
                    message: format!("HTTP {status}: {snippet}"),
                }
            }
        }
        Err(e) => TestConnectionResult {
            ok: false,
            latency_ms: started.elapsed().as_millis() as u64,
            message: format!("请求失败: {e}"),
        },
    }
}

pub async fn fetch_models(
    protocol: ApiProtocol,
    base_url: String,
    api_key: String,
) -> Result<Vec<String>, String> {
    let client = build_http_client(20)?;
    let mut headers = HeaderMap::new();

    let url = match protocol {
        ApiProtocol::Openai => {
            if !api_key.trim().is_empty() {
                let auth_val = format!("Bearer {}", api_key.trim());
                headers.insert(
                    AUTHORIZATION,
                    HeaderValue::from_str(&auth_val)
                        .map_err(|_| "API Key 包含非法请求头字符".to_string())?,
                );
            }
            openai_endpoint(&base_url, "/models")
        }
        ApiProtocol::Anthropic => {
            let key = api_key.trim();
            if key.is_empty() {
                return Err("Anthropic 拉取模型列表需要填写 API Key".to_string());
            }
            headers.insert(
                "x-api-key",
                HeaderValue::from_str(key).map_err(|_| "API Key 包含非法字符".to_string())?,
            );
            headers.insert("anthropic-version", HeaderValue::from_static("2023-06-01"));
            let base = normalize_base_url(&ApiProtocol::Anthropic, &base_url);
            format!("{base}/v1/models")
        }
        ApiProtocol::Gemini => {
            let key = api_key.trim();
            if key.is_empty() {
                return Err("Gemini 拉取模型列表需要填写 API Key".to_string());
            }
            headers.insert(
                "x-goog-api-key",
                HeaderValue::from_str(key).map_err(|_| "API Key 包含非法字符".to_string())?,
            );
            let base = gemini_base_versioned(&base_url);
            format!("{base}/models")
        }
    };

    let resp = client
        .get(url)
        .headers(headers)
        .send()
        .await
        .map_err(|e| format!("拉取模型列表失败: {e}"))?;
    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        let snippet: String = body.chars().take(240).collect();
        return Err(format!("HTTP {status}: {snippet}"));
    }

    let val: Value = resp
        .json()
        .await
        .map_err(|e| format!("解析模型列表 JSON 失败: {e}"))?;

    let mut models = Vec::new();
    match protocol {
        ApiProtocol::Openai | ApiProtocol::Anthropic => {
            if let Some(arr) = val.get("data").and_then(|d| d.as_array()) {
                for item in arr {
                    if let Some(id) = item.get("id").and_then(|x| x.as_str()) {
                        models.push(id.to_string());
                    }
                }
            }
        }
        ApiProtocol::Gemini => {
            if let Some(arr) = val.get("models").and_then(|d| d.as_array()) {
                for item in arr {
                    if let Some(name) = item.get("name").and_then(|x| x.as_str()) {
                        models.push(name.trim_start_matches("models/").to_string());
                    }
                }
            }
        }
    }

    models.sort();
    models.dedup();
    Ok(models)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_urls_handles_trailing_slashes_and_anthropic_v1() {
        assert_eq!(
            normalize_base_url(&ApiProtocol::Openai, "https://api.deepseek.com/v1/"),
            "https://api.deepseek.com/v1"
        );
        assert_eq!(
            normalize_base_url(&ApiProtocol::Anthropic, "https://api.anthropic.com/v1/"),
            "https://api.anthropic.com"
        );
        assert_eq!(
            gemini_base_versioned("https://generativelanguage.googleapis.com/"),
            "https://generativelanguage.googleapis.com/v1beta"
        );
    }

    #[test]
    fn parse_sse_for_all_three_protocols() {
        let openai_chunk = parse_sse_data_line(
            &ApiProtocol::Openai,
            r#"{"choices":[{"delta":{"reasoning_content":"想","content":"你好"}}]}"#,
        );
        assert_eq!(openai_chunk.reasoning, "想");
        assert_eq!(openai_chunk.delta, "你好");
        assert!(!openai_chunk.done);

        let done_chunk = parse_sse_data_line(&ApiProtocol::Openai, "[DONE]");
        assert!(done_chunk.done);

        let anthropic_chunk = parse_sse_data_line(
            &ApiProtocol::Anthropic,
            r#"{"type":"content_block_delta","delta":{"type":"text_delta","text":"世界"}}"#,
        );
        assert_eq!(anthropic_chunk.delta, "世界");

        let gemini_chunk = parse_sse_data_line(
            &ApiProtocol::Gemini,
            r#"{"candidates":[{"content":{"parts":[{"text":"测试"}]}}]}"#,
        );
        assert_eq!(gemini_chunk.delta, "测试");
    }

    #[test]
    fn byte_line_buffer_preserves_split_multibyte_utf8_cjk() {
        // Split a 3-byte Chinese UTF-8 character ('中' = E4 B8 AD) across two chunks.
        let line = "data: {\"choices\":[{\"delta\":{\"content\":\"中文\"}}]}\n".as_bytes();
        let split_at = line.iter().position(|&b| b == 0xE4).unwrap() + 1;
        let mut buf = Vec::new();
        buf.extend_from_slice(&line[..split_at]);
        assert!(drain_byte_lines(&mut buf).is_empty());

        buf.extend_from_slice(&line[split_at..]);
        let drained = drain_byte_lines(&mut buf);
        assert_eq!(drained.len(), 1);
        let data = drained[0].strip_prefix("data:").unwrap();
        let parsed = parse_sse_data_line(&ApiProtocol::Openai, data);
        assert_eq!(parsed.delta, "中文");
    }

    #[tokio::test]
    async fn stream_registry_cancel_wakes_waiter_immediately() {
        let registry = StreamRegistry::default();
        let token = registry.register("req-1");
        let notified = token.notify.notified();
        assert!(registry.cancel("req-1"));
        assert!(token.cancelled.load(Ordering::SeqCst));
        tokio::time::timeout(Duration::from_millis(200), notified)
            .await
            .expect("notify waiter should resolve immediately");
        registry.remove("req-1");
    }
}
