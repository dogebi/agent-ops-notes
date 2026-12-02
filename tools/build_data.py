#!/usr/bin/env python3
"""Build data.js for the gallery from Windows OCR output.

Captions are taken from the capture's own on-screen text: the line with the
best Hangul density wins, so the caption is what the screenshot actually says
rather than an invented description.
"""
import json
import os
import re
import csv

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OCR = r"C:\Users\BS-AI\AppData\Local\Temp\ocr_ko.jsonl"
MAP = r"C:\Users\BS-AI\AppData\Local\Temp\imgmap.csv"
OUT = os.path.join(ROOT, "js", "data.js")

HANGUL = re.compile(r"[\uac00-\ud7a3]")
JUNK = re.compile(r"[~^\[\]{}<>|\\_=+*@#$%&]+")

CHAPTERS = [
    ("intro", ["한 컴퓨터", "병렬", "동시", "전부 제어", "나눠서"]),
    ("herdr", ["herdr", "pane", "tmux", "탭", "에이전트 스킬"]),
    ("remote", ["paseo", "orca", "데몬", "daemon", "relay", "폰", "맥미니", "백미니", "채팅 화면"]),
    ("delegate", ["다섯 가지", "스펙", "plan", "skill", "스킬", "우선순위", "작업 관리", "워크플로우"]),
    ("verify", ["테스트", "test", "hook", "PostToolUse", "검증", "exit 2", "하네스", "에러"]),
    ("review", ["리뷰", "지침", "P0", "P1", "P2", "PR", "CLAUDE.md", "코드베이스"]),
    ("security", ["보안", "암호화", "서버", "infrastructure", "DB", "접근", "비밀키", "jdk"]),
    ("rust", ["러스트", "rust", "cargo", "borrow", "소유권", "ownership", "E05"]),
    ("live", ["opus", "차트", "레이싱", "펠리컨", "브라우저", "webgpu", "video", "그림", "판서", "모델"]),
]


def score(line: str) -> float:
    line = line.strip()
    if len(line) < 6:
        return -1
    hangul = len(HANGUL.findall(line)) / len(line)
    spaces = line.count(" ") / max(len(line), 1)
    latin = len(re.findall(r"[A-Za-z]", line)) / len(line)
    junk = len(JUNK.findall(line)) / max(len(line), 1)
    digits = len(re.findall(r"\d", line)) / max(len(line), 1)
    return hangul * 2.2 + spaces * 1.2 + latin * 0.5 - junk * 0.8 - digits * 1.4


def clean(line: str) -> str:
    line = re.sub(r"\s+", " ", line).strip(" .,·-|")
    return line


def main() -> int:
    ocr = {}
    for raw in open(OCR, encoding="utf-8"):
        obj = json.loads(raw)
        ocr[obj["name"]] = obj.get("lines") or []
    rows = list(csv.reader(open(MAP, encoding="utf-8")))

    items = []
    for name, original in rows:
        idx = int(name[3:6])
        lines = [clean(l) for l in ocr.get(name, []) if l.strip()]
        head = lines[:4]
        ranked_head = sorted(((score(l) + 0.4, l) for l in head), reverse=True)
        ranked = sorted(((score(l), l) for l in lines), reverse=True)
        pool = ranked_head if ranked_head and ranked_head[0][0] > 1.0 else ranked
        best = pool[0][1] if pool and pool[0][0] > 0.9 else ""
        extra = ""
        for s, l in ranked[1:]:
            if s > 1.4 and l != best and len(l) > 10:
                extra = l
                break
        caption = best or "화면 캡처"
        caption = caption[:110].rstrip()

        title_text = " ".join(lines[:3]).lower()
        body_text = " ".join(lines).lower()
        chapter, hits = "misc", 0
        for key, words in CHAPTERS:
            n = 3 * sum(1 for w in words if w.lower() in title_text)
            n += sum(1 for w in words if w.lower() in body_text)
            if n > hits:
                chapter, hits = key, n
        items.append({
            "i": idx,
            "cap": caption,
            "ch": chapter,
            "src": original,
            "lines": len(lines),
            "kw": " ".join(lines)[:240],
        })

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("window.AGENT_NOTE_IMAGES = ")
        json.dump(items, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")

    from collections import Counter
    print(Counter(i["ch"] for i in items))
    for it in items[:6]:
        print(it["i"], it["ch"], it["cap"])
    print("wrote", OUT, os.path.getsize(OUT), "bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
