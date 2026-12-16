#!/usr/bin/env python3
"""Extract and cross-check factual Anand championship scores, not annotations."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import quote

import chess
import chess.pgn
from bs4 import BeautifulSoup

MATCHES = {2008: ("Kramnik", 11), 2010: ("Topalov", 12),
           2012: ("Gelfand", 12), 2013: ("Carlsen", 10), 2014: ("Carlsen", 11)}
RESULTS = {"1-0", "0-1", "1/2-1/2"}
LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/"
HEAD = re.compile(r"Game (\d+),\s*(\w+)\s*[–—-]\s*(\w+),\s*(½[–-]½|[01][–-][01])")
SCORE = re.compile(r"(?<![\d.])1\.\s*(?=[a-hNBRQK])[\s\S]*?(?:½\s*[–-]\s*½|1/2\s*[–-]\s*1/2|(?:1\s*[–-]\s*0|0\s*[–-]\s*1))(?![\d])")
# Tactical prose and analysis variations are deliberately not accepted as moves.

def parse_score(text):
    text = text.replace("\u00a0", " ").replace("½", "1/2").replace("–", "-").replace("−", "-")
    text = re.sub(r"\(\s*diagram\s*\)", " ", text, flags=re.I)
    text = re.sub(r"(\d+)\s*\.\s*(\.\s*\.)?", lambda m: m[1] + ("... " if m[2] else ". "), text)
    tokens = text.split()
    if not tokens or tokens[-1] not in RESULTS:
        raise ValueError("Score is missing a final result")
    result = tokens.pop()
    board = chess.Board()
    moves = []
    for token in tokens:
        if m := re.fullmatch(r"(\d+)(\.|\.\.\.)", token):
            if int(m[1]) != board.fullmove_number or (m[2] == ".") != board.turn:
                raise ValueError(f"Wrong move number {token} at ply {board.ply()}")
            continue
        move = board.parse_san(token.rstrip("!?"))
        if not move:
            raise ValueError("Null move in recorded game")
        board.push(move)
        moves.append(move.uci())
    if len(moves) < 20:
        raise ValueError("Unexpectedly short game")
    return result, " ".join(moves)


def reference_games(path, opponent, rounds, date_year):
    rows = {}
    with path.open(encoding="utf-8-sig", errors="strict") as text:
        while game := chess.pgn.read_game(text):
            h = game.headers
            if h["Event"] not in ("WCh", f"WCh {date_year}"):
                continue
            if not h["Round"].isdigit() or not 1 <= int(h["Round"]) <= rounds:
                continue
            number = int(h["Round"])
            white, black = h["White"].split(",")[0], h["Black"].split(",")[0]
            if game.errors or sorted((white, black)) != sorted(("Anand", opponent)) or number in rows:
                raise ValueError(f"Unverified reference: {path.name} game {number}")
            date = h["Date"]
            if not re.fullmatch(r"\d{4}\.\d{2}\.\d{2}", date):
                raise ValueError(f"Missing reference date: {path.name} game {number}")
            rows[number] = (white, black, h["Result"], date,
                            " ".join(move.uci() for move in game.mainline_moves()))
    if set(rows) != set(range(1, rounds + 1)):
        raise ValueError(f"Reference round count mismatch: {path.name}")
    return rows


def extract_year(html_path, pgn_path, year):
    opponent, rounds = MATCHES[year]
    reference = reference_games(pgn_path, opponent, rounds, year)
    html = html_path.read_text(encoding="utf-8")
    ids = set(re.findall(r'"wgRevisionId":(\d+)', html))
    if len(ids) != 1:
        raise ValueError(f"Expected an identifiable Wikipedia revision for {year}")
    rev = ids.pop()
    base = f"https://en.wikipedia.org/w/index.php?title=World_Chess_Championship_{year}&oldid={rev}"
    soup = BeautifulSoup(html, "html.parser")
    for sup in soup.select("sup.reference, .mw-editsection"):
        sup.decompose()
    current = None
    output = {}
    for el in soup.find_all(("h2", "h3", "h4", "h5", "p", "dd", "pre", "blockquote", "b", "div")):
        label = el.get_text(" ", strip=True)
        if el.name in ("h2", "h3", "h4", "h5"):
            current = None
            if h := HEAD.fullmatch(label):
                n, white, black, result = h.groups()
                if int(n) <= rounds and set((white, black)) == {"Anand", opponent}:
                    current = (int(n), white, black, result.replace("½", "1/2").replace("–", "-"),
                               el.get("id") or label.replace(" ", "_"))
            continue
        if not current or len(label) < 75:
            continue
        n, white, black, expected, anchor = current
        rw, rb, rr, date, ref_moves = reference[n]
        if n in output:
            continue
        if (white, black, expected) != (rw, rb, rr):
            raise ValueError(f"Player/result mismatch: {year} game {n}")
        for candidate in SCORE.finditer(label):
            try:
                result, moves = parse_score(candidate[0])
            except ValueError:
                continue
            if result != expected or moves != ref_moves:
                continue
            color = "white" if white == "Anand" else "black"
            ident = hashlib.sha256((color + ":" + moves).encode()).hexdigest()[:24]
            output[n] = dict(id=ident, color=color, event=f"World Chess Championship {year}",
                             date=date, round=n, result=result, opponent=opponent, speed="classical",
                             moves=moves, source=f"{base}#{quote(anchor)}")
            break
    absent = sorted(set(reference) - set(output))
    return output, dict(year=year, revision=rev, source=base,
                        verificationSha256=hashlib.sha256(pgn_path.read_bytes()).hexdigest(),
                        missingRounds=absent)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("sources", type=Path, help="wiki-YYYY.html and check-YYYY.pgn files")
    p.add_argument("--output", required=True, type=Path)
    args = p.parse_args()
    rows, manifest = [], []
    for year in MATCHES:
        batch, source = extract_year(args.sources / f"wiki-{year}.html",
                                     args.sources / f"check-{year}.pgn", year)
        rows.extend(batch[n] for n in sorted(batch))
        manifest.append(source)
    if len({r["id"] for r in rows}) != len(rows):
        raise ValueError("Duplicate scores")
    result = dict(source="English Wikipedia contributors", license=LICENSE,
                  matches=manifest, games=rows)
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n",
                           encoding="utf-8")
    print(json.dumps(dict(total=len(rows), byEvent=collections.Counter(r["event"] for r in rows),
                          missing={m["year"]: m["missingRounds"] for m in manifest})))


if __name__ == "__main__":
    main()

