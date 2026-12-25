//! Optional "smart" part. Only runs when you click "AI recap" (or "Test" in
//! Settings) and only if you've added an API key. Sends the short text recap
//! (app + project names and times) — never screenshots or file contents.

use crate::store::{Recap, Settings};

fn call(key: &str, model: &str, prompt: &str, max_tokens: u32) -> Result<String, String> {
    let key = key.trim();
    if key.is_empty() {
        return Err(
            "I need a brain upgrade first. Add a Claude API key in Settings → AI recaps.".into(),
        );
    }
    let body = serde_json::json!({
        "model": model,
        "max_tokens": max_tokens,
        "messages": [{ "role": "user", "content": prompt }]
    });
    let resp = ureq::post("https://api.anthropic.com/v1/messages")
        .timeout(std::time::Duration::from_secs(40))
        .set("x-api-key", key)
        .set("anthropic-version", "2023-06-01")
        .set("content-type", "application/json")
        .send_json(body);

    match resp {
        Ok(r) => {
            let v: serde_json::Value = r.into_json().map_err(|e| e.to_string())?;
            v["content"][0]["text"]
                .as_str()
                .map(|s| s.trim().to_string())
                .ok_or_else(|| "Got an empty answer. Try again in a bit?".to_string())
        }
        Err(ureq::Error::Status(code, r)) => {
            let body = r.into_string().unwrap_or_default();
            let msg = serde_json::from_str::<serde_json::Value>(&body)
                .ok()
                .and_then(|v| v["error"]["message"].as_str().map(|s| s.to_string()))
                .unwrap_or_else(|| body.chars().take(140).collect());
            Err(match code {
                401 => "That API key didn't work (401). Double-check it in Settings.".into(),
                _ => format!("AI error {code}: {msg}"),
            })
        }
        Err(e) => Err(format!("Couldn't reach the AI: {e}")),
    }
}

pub fn summarize(settings: &Settings, recap: &Recap) -> Result<String, String> {
    let period = if recap.days == 1 {
        "today".to_string()
    } else {
        format!("the last {} days", recap.days)
    };
    let prompt = format!(
        "You are {name}, a tiny, cheerful desk pet living on the user's computer screen. \
{into}\
Here is a log of what they did on their computer {period}:\n\n{log}\n\
Important: time in video players or streaming sites (IINA, VLC, QuickTime, Netflix, YouTube…) and music apps \
is leisure and rest, not work. Never call watching a movie or listening to music a project, and don't imply \
they were working while they were resting. \
Write a short recap in your pet voice (3-4 sentences, max 70 words): what they mostly worked on, \
one thing worth celebrating, and one gentle, specific suggestion (e.g. a project they haven't touched, or a break). \
Plain text, no markdown, at most one emoji.",
        name = settings.pet_name,
        into = match crate::hobbies::in_words(&crate::hobbies::known(&settings.hobbies)) {
            w if w.is_empty() => String::new(),
            w => format!("The user is into: {w}. "),
        },
        log = recap.text
    );
    call(
        &settings.anthropic_api_key,
        &settings.ai_model,
        &prompt,
        300,
    )
}

pub fn ping(settings: &Settings) -> Result<String, String> {
    call(
        &settings.anthropic_api_key,
        &settings.ai_model,
        &format!(
            "You are {}, a tiny desk pet. Say a super short happy hello (max 8 words) because you just got connected to your brain.",
            settings.pet_name
        ),
        40,
    )
}
