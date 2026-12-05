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


_THINK = re.compile(r"<\|channel>.*?<channel\|>", re.S)
_THOUGHT_WORD = re.compile(r"^\s*thought(?=[A-Z\u0900-\u097f*\[])")


def clean_text(text):
    """Removes any leftover model control tokens from what the customer will read, including a leaked 'thought' marker
    (the model sometimes starts an answer with its thinking channel, which shows up as the word 'thought' stuck to the first word)."""
    t = _THINK.sub("", text or "")
    t = _TOKEN.sub("", t).strip()
    return _THOUGHT_WORD.sub("", t).strip()
