"""Small safety nets around the AI model's output."""
import json
import re

_CALL = re.compile(r"<\|tool_call>call:(\w+)\{(.*?)\}<tool_call\|>", re.S)
_ARG = re.compile(r'(\w+):<\|"\|>(.*?)<\|"\|>', re.S)
_TOKEN = re.compile(r"<\|[^>]*>|<[a-z_]*\|>")


def parse_inline_calls(text):
    """The model sometimes writes its tool call as plain text ("<|tool_call>call:find_service{query:<|"|>termite<|"|>}<tool_call|>")
    instead of using the tool-calling channel. This reads those back into proper tool calls."""
    calls = []
    for i, m in enumerate(_CALL.finditer(text or "")):
        args = {k: v.strip() for k, v in _ARG.findall(m.group(2))}
        calls.append({"id": f"call_inline{i}", "type": "function", "function": {"name": m.group(1), "arguments": json.dumps(args)}})
    return calls


def clean_text(text):
    """Removes any leftover model control tokens from what the customer will read."""
    return _TOKEN.sub("", text or "").strip()
