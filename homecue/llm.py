"""Tiny Cloudflare Workers AI client (standard library only, so there is nothing to install or break).
It tries the main model first and falls back to a second model if the first one fails."""
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

PRIMARY = os.environ.get("HOMECUE_MODEL", "@cf/google/gemma-4-26b-a4b-it")
FALLBACK = os.environ.get("HOMECUE_FALLBACK_MODEL", "@cf/meta/llama-3.3-70b-instruct-fp8-fast")
TIMEOUT = float(os.environ.get("HOMECUE_TIMEOUT", "16"))


class LLMError(Exception):
    """The model could not answer (no key, daily limit, outage). The agent then uses its no-AI fallback."""


def _creds():
    acct, tok = os.environ.get("CLOUDFLARE_ACCOUNT_ID"), os.environ.get("CLOUDFLARE_API_TOKEN")
    if not (acct and tok):   # local development only: read a git-ignored .env next to the project
        env = Path(__file__).resolve().parent.parent / ".env"
        if env.exists():
            for line in env.read_text(encoding="utf-8").splitlines():
                if "=" in line and not line.lstrip().startswith("#"):
                    k, v = line.strip().split("=", 1)
                    v = v.strip().strip('"').strip("'")
                    if k == "CLOUDFLARE_ACCOUNT_ID":
                        acct = acct or v
                    if k == "CLOUDFLARE_API_TOKEN":
                        tok = tok or v
    return acct, tok


def configured():
    a, t = _creds()
    return bool(a and t)


def _call(model, messages, tools, max_tokens, temperature):
    acct, tok = _creds()
    if not (acct and tok):
        raise LLMError("AI key is not configured")
    body = {"messages": messages, "max_tokens": max_tokens, "temperature": temperature}
    if tools:
        body["tools"] = tools
    if "gemma" in model:
        body["chat_template_kwargs"] = {"enable_thinking": False}
    req = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/run/{model}",
        data=json.dumps(body).encode(), headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            data = json.load(r)
            hdr_neurons = r.headers.get("cf-ai-neurons")
    except urllib.error.HTTPError as e:
        try:
            msg = json.load(e).get("errors", [{}])[0].get("message", "")
        except Exception:  # noqa: BLE001
            msg = ""
        raise LLMError(f"HTTP {e.code} {msg[:120]}") from None
    except Exception as e:  # noqa: BLE001  (timeouts, DNS, connection)
        raise LLMError(type(e).__name__) from None
    res = data.get("result", data)
    choice = (res.get("choices") or [{}])[0]
    msg = choice.get("message") or {}
    if not msg and res.get("response"):
        msg = {"content": res["response"]}
    usage = res.get("usage") or {}
    neurons = usage.get("neurons")
    if neurons is None:
        try:
            neurons = float(hdr_neurons or 0)
        except (TypeError, ValueError):
            neurons = 0.0
    return {"message": msg, "finish": choice.get("finish_reason"), "model": model, "neurons": float(neurons or 0), "tokens": usage.get("total_tokens")}


def chat(messages, tools=None, max_tokens=700, temperature=0.2):
    """Returns {"message", "finish", "model"}. Raises LLMError only when both models fail."""
    errors = []
    for model in (PRIMARY, FALLBACK):
        if not model:
            continue
        try:
            return _call(model, messages, tools, max_tokens, temperature)
        except LLMError as e:
            errors.append(f"{model.split('/')[-1]}: {e}")
            if "not configured" in str(e):
                break
            time.sleep(0.4)
    raise LLMError("; ".join(errors))
