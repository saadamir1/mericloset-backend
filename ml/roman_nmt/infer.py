"""Roman Urdu → English using hasyarshad/roman-urdu-translator (MIT).

Inference only. Weights stay on D: and are not committed.
Source: https://huggingface.co/hasyarshad/roman-urdu-translator
"""
from __future__ import annotations

import os
from pathlib import Path

import torch

from .model import build_transformer

DIRECTION_TOKENS = {"en": "[2EN]", "ur": "[2UR]"}
DEFAULT_EXPORT = Path(os.environ.get(
    "ROMAN_NMT_DIR",
    r"D:\MYAPPS\caches\hf-local\hasyarshad-src\export",
))

_INSTANCE = None


def causal_mask(size, device=None):
    mask = torch.ones((1, size, size), dtype=torch.bool, device=device)
    return torch.tril(mask)


def decode_tokens(tokenizer, token_ids) -> str:
    special = ["[SOS]", "[EOS]", "[PAD]", "[UNK]", *DIRECTION_TOKENS.values()]
    special_ids = {tokenizer.token_to_id(token) for token in special}
    kept = [int(i) for i in token_ids if int(i) not in special_ids]
    return tokenizer.decode(kept).strip()


def encode_source(sentence: str, tokenizer, to_lang: str, seq_len: int, device):
    ids = tokenizer.encode(sentence).ids
    ids = ids[: seq_len - 2]
    tag_id = tokenizer.token_to_id(DIRECTION_TOKENS[to_lang])
    source = torch.tensor(
        [tag_id] + ids + [tokenizer.token_to_id("[EOS]")],
        dtype=torch.int64,
        device=device,
    ).unsqueeze(0)
    source_mask = torch.ones((1, 1, 1, source.size(1)), dtype=torch.bool, device=device)
    return source, source_mask


@torch.no_grad()
def greedy_decode(model, source, source_mask, tokenizer, max_len, device):
    sos_idx = tokenizer.token_to_id("[SOS]")
    eos_idx = tokenizer.token_to_id("[EOS]")
    pad_idx = tokenizer.token_to_id("[PAD]")
    encoder_output = model.encode(source, source_mask)
    batch_size = source.size(0)
    decoder_input = torch.full((batch_size, 1), sos_idx, dtype=torch.int64, device=device)
    finished = torch.zeros(batch_size, dtype=torch.bool, device=device)
    while decoder_input.size(1) < max_len:
        decoder_mask = causal_mask(decoder_input.size(1), device=device)
        out = model.decode(encoder_output, source_mask, decoder_input, decoder_mask)
        logits = model.project(out[:, -1])
        next_token = logits.argmax(dim=-1)
        next_token = torch.where(finished, torch.full_like(next_token, pad_idx), next_token)
        decoder_input = torch.cat([decoder_input, next_token.unsqueeze(1)], dim=1)
        finished |= next_token == eos_idx
        if bool(finished.all()):
            break
    return decoder_input


class Translator:
    def __init__(self, export_dir=None, device=None):
        export_dir = Path(export_dir or DEFAULT_EXPORT)
        model_path = export_dir / "model.pt"
        tokenizer_path = export_dir / "tokenizer_joint.json"
        if not model_path.exists() or not tokenizer_path.exists():
            raise FileNotFoundError(f"Roman Urdu translator files missing in {export_dir}")
        self.device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        from tokenizers import Tokenizer

        self.tokenizer = Tokenizer.from_file(str(tokenizer_path))
        bundle = torch.load(model_path, map_location="cpu", weights_only=True)
        self.config = bundle["config"]
        vocab_size = self.tokenizer.get_vocab_size()
        self.model = build_transformer(
            vocab_size,
            vocab_size,
            self.config["seq_len"],
            self.config["seq_len"],
            d_model=self.config["d_model"],
            N=self.config["num_layers"],
            h=self.config["num_heads"],
            dropout=self.config["dropout"],
            d_ff=self.config["d_ff"],
            use_flash=self.config["use_flash_attention"],
        )
        weights = {
            k: (v.float() if v.is_floating_point() else v)
            for k, v in bundle["model_state_dict"].items()
        }
        self.model.load_state_dict(weights)
        self.model.to(self.device).eval()

    @torch.no_grad()
    def translate_to_english(self, sentence: str) -> str:
        sentence = str(sentence).strip()
        if not sentence:
            return ""
        source, source_mask = encode_source(
            sentence, self.tokenizer, "en", self.config["seq_len"], self.device
        )
        max_len = min(self.config["seq_len"], source.size(1) + self.config["val_max_new_tokens"])
        ids = greedy_decode(self.model, source, source_mask, self.tokenizer, max_len, self.device)
        return decode_tokens(self.tokenizer, ids[0])


def translator():
    global _INSTANCE
    if _INSTANCE is None:
        _INSTANCE = Translator()
    return _INSTANCE


def translate_roman_urdu(sentence: str) -> str:
    return translator().translate_to_english(sentence)
