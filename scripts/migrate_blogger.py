#!/usr/bin/env python3
"""Deterministic Blogger Atom/XML -> AnalogJS migration pipeline for ZorphDark.

Supports both Google Takeout Blogger 2018 Atom exports (`blogger:type`,
`blogger:status`, `blogger:filename`) and classic Blogger 2008 XML exports
(`kind#post|page|comment`, `link[@rel="alternate"]`, `app:draft`).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import re
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from io import BytesIO
from pathlib import Path
from typing import Any

import yaml
import warnings
from bs4 import BeautifulSoup, Comment, MarkupResemblesLocatorWarning, NavigableString, Tag

warnings.filterwarnings("ignore", category=MarkupResemblesLocatorWarning)
from defusedxml import ElementTree as SafeET
from PIL import Image

CANONICAL_ORIGIN = "https://www.zorphdark.com"
PAGE_SIZE = 12
EXCERPT_WORD_LIMIT = 120

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "app": "http://www.w3.org/2007/app",
    "thr": "http://purl.org/syndication/thread/1.0",
    "blogger2018": "http://schemas.google.com/blogger/2018",
}

KIND_POST = "http://schemas.google.com/blogger/2008/kind#post"
KIND_PAGE = "http://schemas.google.com/blogger/2008/kind#page"
KIND_COMMENT = "http://schemas.google.com/blogger/2008/kind#comment"

ALLOWED_TAGS = {
    "p",
    "br",
    "hr",
    "blockquote",
    "div",
    "span",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "del",
    "ins",
    "code",
    "pre",
    "kbd",
    "samp",
    "mark",
    "sub",
    "sup",
    "small",
    "a",
    "img",
    "figure",
    "figcaption",
    "ul",
    "ol",
    "li",
    "dl",
    "dt",
    "dd",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "caption",
    "cite",
    "q",
    "abbr",
    "time",
    "iframe",
}

DROP_WITH_CONTENT_TAGS = {"script", "style", "object", "embed", "applet", "noscript"}
UNWRAP_TAGS = {"font", "center", "html", "body", "head"}
VOID_TAGS = {"br", "hr", "img"}

ALLOWED_ATTRS: dict[str, set[str]] = {
    "a": {"href", "title", "target", "rel"},
    "img": {"src", "alt", "title", "width", "height", "loading", "decoding"},
    "div": {"class"},
    "blockquote": {"cite"},
    "q": {"cite"},
    "abbr": {"title"},
    "time": {"datetime"},
    "code": {"class"},
    "pre": {"class"},
    "th": {"colspan", "rowspan", "scope"},
    "td": {"colspan", "rowspan"},
    "iframe": {"src", "title", "width", "height", "loading", "allowfullscreen"},
}

ALLOWED_IFRAME_HOSTS = {
    "www.youtube.com",
    "youtube.com",
    "www.youtube-nocookie.com",
    "player.vimeo.com",
}

INTERNAL_HOSTS = {
    "zorphdark.blogspot.com",
    "www.zorphdark.blogspot.com",
    "zorphdark.com",
    "www.zorphdark.com",
}

FEEDBURNER_HOSTS = {
    "feeds.feedburner.com",
    "feeds2.feedburner.com",
}

FORBIDDEN_RESIDUE_PATTERNS: dict[str, re.Pattern[str]] = {
    "http_links": re.compile(r"http://[a-zA-Z0-9]", re.IGNORECASE),
    "zorphdark_blogspot": re.compile(r"zorphdark\.blogspot\.com", re.IGNORECASE),
    "feedburner": re.compile(r"feeds2?\.feedburner\.com", re.IGNORECASE),
    "ua_legacy": re.compile(r"UA-6630811-1", re.IGNORECASE),
    "mobile_param": re.compile(r"[?&]m=1\b", re.IGNORECASE),
}

DEAD_IMAGE_SUBSTRINGS = (
    "img1.blogblog.com/img/icon_feed12.png",
    "img2.blogblog.com/img/icon_feed12.png",
    "feeds.feedburner.com/~fc/",
    "feeds2.feedburner.com/~fc/",
    "feedburner.com/~r/",
)


def slugify_tag(name: str) -> str:
    """Deterministic NFD slugifier shared in behavior with TypeScript `slugifyTag`."""
    normalized = unicodedata.normalize("NFD", name.strip().lower())
    without_diacritics = "".join(
        ch for ch in normalized if unicodedata.category(ch) != "Mn"
    )
    slug = re.sub(r"[^a-z0-9]+", "-", without_diacritics).strip("-")
    return slug or "etiqueta"


def slugify_title(title: str) -> str:
    return slugify_tag(title)[:80].strip("-") or "entrada"


def count_words(html_or_text: str) -> int:
    soup = BeautifulSoup(html_or_text or "", "lxml")
    text = soup.get_text(" ", strip=True)
    return len(re.findall(r"\S+", text))


def plain_excerpt(html: str, max_chars: int = 160) -> str:
    soup = BeautifulSoup(html or "", "lxml")
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()
    if len(text) <= max_chars:
        return text
    truncated = text[: max_chars - 1].rsplit(" ", 1)[0].rstrip(".,;:")
    return f"{truncated}…"


def extract_id_suffix(raw_id: str) -> str:
    if not raw_id:
        return ""
    m = re.search(r"(?:post|page|comment)-(\d+)$", raw_id.strip())
    if m:
        return m.group(1)
    return re.sub(r"[^a-zA-Z0-9_-]", "", raw_id.strip().split(":")[-1])


def normalize_url(
    raw_url: str,
    *,
    is_image: bool = False,
    stats: dict[str, int] | None = None,
) -> str:
    """Rewrite legacy Blogger/ZorphDark/HTTP URLs to canonical HTTPS."""
    url = raw_url.strip()
    if not url:
        return url
    if url.startswith(("#", "mailto:", "tel:", "data:", "/")):
        if url.startswith("/") and ("?m=1" in url or "showComment=" in url):
            url = strip_blogger_params(url, stats)
        return url
    if url.startswith("//"):
        url = f"https:{url}"

    parsed = urllib.parse.urlsplit(url)
    scheme = parsed.scheme.lower()
    if scheme not in ("http", "https"):
        return ""

    host = parsed.netloc.lower().split(":")[0]
    path = parsed.path or ""
    query = parsed.query
    fragment = parsed.fragment

    # Rewrite FeedBurner URLs for ZorphDark
    if host in FEEDBURNER_HOSTS:
        if "zorphdark" in path.lower():
            if stats is not None:
                stats["rewrittenLinks"] += 1
            return f"{CANONICAL_ORIGIN}/rss.xml"
        # Non-zorphdark feedburner -> upgrade to https only? Regex forbids feedburner globally.
        if stats is not None:
            stats["rewrittenLinks"] += 1
        return f"{CANONICAL_ORIGIN}/rss.xml" if not is_image else ""

    # Rewrite internal blogspot / non-www / http zorphdark links to canonical origin
    if host in INTERNAL_HOSTS:
        new_path = path
        if new_path.startswith("/feeds/"):
            new_path = "/rss.xml"
        elif new_path in ("", "/"):
            new_path = "/"
        query_params = urllib.parse.parse_qsl(query, keep_blank_values=True)
        filtered = [
            (k, v) for k, v in query_params if k not in ("m", "showComment")
        ]
        if len(filtered) != len(query_params) and stats is not None:
            stats["strippedParams"] += 1
        new_query = urllib.parse.urlencode(filtered)
        rewritten = urllib.parse.urlunsplit(
            ("https", "www.zorphdark.com", new_path, new_query, fragment)
        )
        if rewritten != raw_url and stats is not None:
            stats["rewrittenLinks"] += 1
        return rewritten

    # Strip Blogger mobile/comment params anywhere else if present
    if query:
        query_params = urllib.parse.parse_qsl(query, keep_blank_values=True)
        filtered = [
            (k, v) for k, v in query_params if k not in ("m", "showComment")
        ]
        if len(filtered) != len(query_params):
            query = urllib.parse.urlencode(filtered)
            if stats is not None:
                stats["strippedParams"] += 1

    # Upgrade any http:// URL to https:// (including es.wikipedia.org, *.blogspot.com, images)
    if scheme == "http":
        scheme = "https"
        if stats is not None:
            stats["rewrittenLinks"] += 1

    return urllib.parse.urlunsplit((scheme, parsed.netloc, path, query, fragment))


def strip_blogger_params(url: str, stats: dict[str, int] | None = None) -> str:
    parsed = urllib.parse.urlsplit(url)
    params = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
    filtered = [(k, v) for k, v in params if k not in ("m", "showComment")]
    if len(filtered) != len(params) and stats is not None:
        stats["strippedParams"] += 1
    return urllib.parse.urlunsplit(
        (parsed.scheme, parsed.netloc, parsed.path, urllib.parse.urlencode(filtered), parsed.fragment)
    )


class ImageLocalizer:
    """Downloads or matches local Blogger album images and saves optimized WebP."""

    def __init__(
        self,
        *,
        enabled: bool,
        albums_dir: Path,
        output_images_dir: Path,
    ) -> None:
        self.enabled = enabled
        self.albums_dir = albums_dir
        self.output_images_dir = output_images_dir
        self.cache: dict[str, tuple[str, int | None, int | None]] = {}
        self.local_index: dict[str, Path] = {}
        self.broken_images: list[dict[str, str]] = []
        self.localized_count = 0
        if self.enabled:
            self.output_images_dir.mkdir(parents=True, exist_ok=True)
            self._index_local_albums()

    def _index_local_albums(self) -> None:
        if not self.albums_dir.exists():
            return
        for p in self.albums_dir.iterdir():
            if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".gif", ".webp"}:
                self.local_index[p.name.lower()] = p
                self.local_index[p.stem.lower()] = p

    def resolve(self, url: str, post_path: str) -> tuple[str, int | None, int | None]:
        if not self.enabled or not url or url.startswith("/"):
            return url, None, None
        if url in self.cache:
            return self.cache[url]

        # Try matching local album filename first
        parsed = urllib.parse.urlsplit(url)
        basename = urllib.parse.unquote(Path(parsed.path).name).lower()
        local_candidate = self.local_index.get(basename)
        if local_candidate is None and basename:
            stem = Path(basename).stem.lower()
            local_candidate = self.local_index.get(stem)

        digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:16]
        target_path = self.output_images_dir / f"{digest}.webp"
        public_src = f"/images/posts/{digest}.webp"

        if target_path.exists():
            try:
                with Image.open(target_path) as im:
                    w, h = im.size
                self.cache[url] = (public_src, w, h)
                return public_src, w, h
            except Exception:
                pass

        raw_bytes: bytes | None = None
        if local_candidate is not None:
            try:
                raw_bytes = local_candidate.read_bytes()
            except OSError:
                raw_bytes = None

        if raw_bytes is None:
            try:
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": "ZorphDark-Migrator/1.0 (+https://www.zorphdark.com)"},
                )
                with urllib.request.urlopen(req, timeout=12) as resp:
                    if resp.status == 200:
                        raw_bytes = resp.read()
                    else:
                        self.broken_images.append(
                            {"url": url, "post": post_path, "reason": f"HTTP {resp.status}"}
                        )
            except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError) as exc:
                self.broken_images.append(
                    {"url": url, "post": post_path, "reason": str(exc)}
                )

        if raw_bytes is None:
            self.cache[url] = (url, None, None)
            return url, None, None

        if parsed.path.lower().endswith(".svg") or raw_bytes.lstrip().startswith((b"<svg", b"<?xml")):
            svg_target = self.output_images_dir / f"{digest}.svg"
            svg_public = f"/images/posts/{digest}.svg"
            svg_target.write_bytes(raw_bytes)
            self.localized_count += 1
            self.cache[url] = (svg_public, None, None)
            return svg_public, None, None

        try:
            with Image.open(BytesIO(raw_bytes)) as img:
                if img.mode in ("RGBA", "LA", "P"):
                    img = img.convert("RGBA")
                else:
                    img = img.convert("RGB")
                max_w = 1200
                if img.width > max_w:
                    ratio = max_w / img.width
                    img = img.resize((max_w, max(1, int(img.height * ratio))), Image.Resampling.LANCZOS)
                w, h = img.size
                img.save(target_path, format="WEBP", quality=80, method=6)
            self.localized_count += 1
            self.cache[url] = (public_src, w, h)
            return public_src, w, h
        except Exception as exc:
            self.broken_images.append(
                {"url": url, "post": post_path, "reason": f"decode_error: {exc}"}
            )
            self.cache[url] = (url, None, None)
            return url, None, None


def sanitize_html(
    raw_html: str,
    *,
    post_path: str,
    stats: dict[str, int],
    localizer: ImageLocalizer | None = None,
    is_comment: bool = False,
) -> str:
    """Strict allowlist HTML sanitizer preserving literary formatting."""
    if not raw_html or not raw_html.strip():
        return ""

    # Replace legacy literal http://zorphdark.blogspot.com in raw text as well
    soup = BeautifulSoup(raw_html, "lxml")

    # Remove HTML comments
    for comment in soup.find_all(string=lambda text: isinstance(text, Comment)):
        comment.extract()

    # Work on body contents if lxml wrapped them
    container = soup.body if soup.body is not None else soup

    for el in list(container.find_all(True)):
        if el.decomposed or el.parent is None:
            continue
        tag_name = el.name.lower()

        if tag_name in DROP_WITH_CONTENT_TAGS:
            el.decompose()
            stats["sanitizedElements"] += 1
            continue

        if tag_name == "h1":
            # Keep a single <h1> per page for the article title
            el.name = "h2"
            tag_name = "h2"

        if tag_name in UNWRAP_TAGS or tag_name not in ALLOWED_TAGS:
            el.unwrap()
            stats["sanitizedElements"] += 1
            continue

        # Validate iframe allowlist
        if tag_name == "iframe":
            src = normalize_url(el.get("src", ""), stats=stats)
            host = urllib.parse.urlsplit(src).netloc.lower()
            if not src or host not in ALLOWED_IFRAME_HOSTS:
                el.decompose()
                stats["sanitizedElements"] += 1
                continue
            el.attrs = {
                "src": src,
                "title": el.get("title") or "Contenido multimedia incrustado",
                "width": el.get("width") or "560",
                "height": el.get("height") or "315",
                "loading": "lazy",
                "allowfullscreen": "",
            }
            continue

        # Strip disallowed attributes (style, on*, align, border, etc.)
        allowed = ALLOWED_ATTRS.get(tag_name, set())
        new_attrs: dict[str, Any] = {}
        for attr, val in list(el.attrs.items()):
            attr_l = attr.lower()
            if attr_l.startswith("on") or attr_l == "style":
                stats["strippedAttrs"] += 1
                continue
            if attr_l not in allowed:
                continue
            if attr_l == "class":
                classes = val if isinstance(val, list) else str(val).split()
                if tag_name == "div":
                    kept = [c for c in classes if c == "cite-author"]
                else:
                    kept = [c for c in classes if c.startswith("language-")]
                if kept:
                    new_attrs["class"] = kept
                continue
            new_attrs[attr_l] = val

        # Normalize links
        if tag_name == "a":
            if isinstance(new_attrs.get("title"), str) and "http://" in new_attrs["title"].lower():
                new_attrs["title"] = re.sub(r"http://", "https://", new_attrs["title"], flags=re.IGNORECASE)
                stats["rewrittenLinks"] += 1
            href = new_attrs.get("href", "")
            if isinstance(href, str) and href:
                norm_href = normalize_url(href, stats=stats)
                if not norm_href:
                    el.unwrap()
                    continue
                new_attrs["href"] = norm_href
            else:
                el.unwrap()
                continue
            if new_attrs.get("target") == "_blank":
                new_attrs["rel"] = "noopener noreferrer"
            elif "rel" in new_attrs and not isinstance(new_attrs["rel"], list):
                new_attrs["rel"] = str(new_attrs["rel"])
            if is_comment:
                new_attrs["rel"] = "nofollow noopener noreferrer"

        # Normalize images
        if tag_name == "img":
            src = new_attrs.get("src", "")
            if not isinstance(src, str) or not src:
                el.decompose()
                continue
            if any(dead in src.lower() for dead in DEAD_IMAGE_SUBSTRINGS):
                # Remove dead FeedBurner / BlogBlog tracker icons and parent empty link
                parent = el.parent
                el.decompose()
                stats["sanitizedElements"] += 1
                if isinstance(parent, Tag) and parent.name == "a" and not parent.get_text(strip=True) and not parent.find("img"):
                    parent.decompose()
                continue
            norm_src = normalize_url(src, is_image=True, stats=stats)
            if not norm_src:
                el.decompose()
                continue
            w_val = new_attrs.get("width")
            h_val = new_attrs.get("height")
            if localizer is not None:
                norm_src, loc_w, loc_h = localizer.resolve(norm_src, post_path)
                if loc_w and loc_h:
                    w_val = str(loc_w)
                    h_val = str(loc_h)
            new_attrs["src"] = norm_src
            new_attrs["alt"] = str(new_attrs.get("alt") or "").strip()
            new_attrs["loading"] = "lazy"
            new_attrs["decoding"] = "async"
            if w_val and re.match(r"^\d+$", str(w_val)):
                new_attrs["width"] = str(w_val)
            else:
                new_attrs.pop("width", None)
            if h_val and re.match(r"^\d+$", str(h_val)):
                new_attrs["height"] = str(h_val)
            else:
                new_attrs.pop("height", None)

        # Rewrite cite attribute
        if tag_name in ("blockquote", "q") and "cite" in new_attrs:
            new_attrs["cite"] = normalize_url(str(new_attrs["cite"]), stats=stats)

        el.attrs = new_attrs

    # Rewrite forbidden plain-text URLs left inside text nodes
    for node in list(container.find_all(string=True)):
        if isinstance(node, NavigableString):
            original = str(node)
            updated = re.sub(
                r"https?://(?:www\.)?zorphdark\.blogspot\.com",
                CANONICAL_ORIGIN,
                original,
                flags=re.IGNORECASE,
            )
            updated = re.sub(
                r"http://(?:www\.)?zorphdark\.com",
                CANONICAL_ORIGIN,
                updated,
                flags=re.IGNORECASE,
            )
            updated = re.sub(
                r"https?://feeds2?\.feedburner\.com/[^\s<\"']+",
                f"{CANONICAL_ORIGIN}/rss.xml",
                updated,
                flags=re.IGNORECASE,
            )
            updated = re.sub(r"http://", "https://", updated, flags=re.IGNORECASE)
            updated = re.sub(r"[?&]m=1\b", "", updated, flags=re.IGNORECASE)
            if updated != original:
                stats["rewrittenLinks"] += 1
                node.replace_with(updated)

    # Clean empty <a> tags created after stripping dead icons
    for a in list(container.find_all("a")):
        if not a.get_text(strip=True) and not a.find("img"):
            a.decompose()

    # Serialize inner HTML of container
    html = "".join(str(child) for child in container.contents).strip()
    return html


def build_excerpt_html(sanitized_html: str, word_count: int) -> tuple[str, bool]:
    """Return full HTML for short micro-essays (<= 120 words), truncated HTML otherwise."""
    if word_count <= EXCERPT_WORD_LIMIT:
        return sanitized_html, False

    soup = BeautifulSoup(sanitized_html, "lxml")
    container = soup.body if soup.body is not None else soup
    kept_parts: list[str] = []
    running_words = 0

    for child in container.children:
        if isinstance(child, NavigableString):
            text = str(child).strip()
            if not text:
                continue
            kept_parts.append(text)
            running_words += len(text.split())
        elif isinstance(child, Tag):
            child_words = count_words(str(child))
            if kept_parts and running_words + child_words > EXCERPT_WORD_LIMIT:
                break
            kept_parts.append(str(child))
            running_words += child_words
        if running_words >= EXCERPT_WORD_LIMIT:
            break

    return "\n".join(kept_parts).strip(), True


def extract_entry_type(entry: Any) -> str:
    """Detect POST, PAGE, or COMMENT across Blogger 2018 and 2008 schemas."""
    bt = entry.findtext("blogger2018:type", "", NS).strip().upper()
    if bt in ("POST", "PAGE", "COMMENT"):
        return bt
    for cat in entry.findall("atom:category", NS):
        term = cat.attrib.get("term", "")
        if term == KIND_POST:
            return "POST"
        if term == KIND_PAGE:
            return "PAGE"
        if term == KIND_COMMENT:
            return "COMMENT"
    return "UNKNOWN"


def extract_is_draft(entry: Any) -> bool:
    bs = entry.findtext("blogger2018:status", "", NS).strip().upper()
    if bs == "DRAFT":
        return True
    if bs == "LIVE":
        return False
    draft_el = entry.find("app:control/app:draft", NS)
    if draft_el is not None and (draft_el.text or "").strip().lower() == "yes":
        return True
    return False


def extract_original_path(entry: Any, entry_type: str, published: str, title: str) -> str:
    # 2018 schema: <blogger:filename>/YYYY/MM/slug.html</blogger:filename>
    fn = entry.findtext("blogger2018:filename", "", NS).strip()
    if fn:
        return fn if fn.startswith("/") else f"/{fn}"

    # 2008 schema: <link rel="alternate" type="text/html" href="..."/>
    for link in entry.findall("atom:link", NS):
        if link.attrib.get("rel") == "alternate" and link.attrib.get("type", "text/html") == "text/html":
            href = link.attrib.get("href", "").strip()
            if href:
                parsed = urllib.parse.urlsplit(href)
                if parsed.path and parsed.path.endswith(".html"):
                    return parsed.path

    # Deterministic fallback
    slug = slugify_title(title)
    if entry_type == "PAGE":
        return f"/p/{slug}.html"
    year = published[:4] if len(published) >= 4 else "2008"
    month = published[5:7] if len(published) >= 7 else "01"
    return f"/{year}/{month}/{slug}.html"


def extract_labels(entry: Any) -> list[str]:
    labels: list[str] = []
    seen_slugs: set[str] = set()
    for cat in entry.findall("atom:category", NS):
        term = (cat.attrib.get("term") or "").strip()
        if not term or term.startswith("http://schemas.google.com/blogger/"):
            continue
        slug = slugify_tag(term)
        if slug not in seen_slugs:
            seen_slugs.add(slug)
            labels.append(term)
    return labels


def parse_author(entry: Any) -> str:
    name = entry.findtext("atom:author/atom:name", "", NS).strip()
    return name or "ZorphDark"


def dump_frontmatter(data: dict[str, Any]) -> str:
    return yaml.safe_dump(
        data,
        allow_unicode=True,
        sort_keys=False,
        default_flow_style=False,
        width=1000,
    ).strip()


def load_noindex_list(path: Path | None) -> set[str]:
    if not path or not path.exists():
        return set()
    items: set[str] = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        cleaned = line.strip()
        if cleaned and not cleaned.startswith("#"):
            items.add(cleaned)
    return items


def run_migration(
    *,
    input_path: Path,
    output_dir: Path,
    noindex_under_words: int = 0,
    noindex_list_path: Path | None = None,
    skip_comments: bool = False,
    download_images: bool = False,
    albums_dir: Path | None = None,
) -> dict[str, Any]:
    tree = SafeET.parse(str(input_path))
    root = tree.getroot()

    posts_dir = output_dir / "src" / "content" / "posts"
    pages_dir = output_dir / "src" / "content" / "pages"
    public_data_dir = output_dir / "public" / "data"
    comments_dir = public_data_dir / "comments"
    app_data_dir = output_dir / "src" / "app" / "data"
    content_index_dir = output_dir / "src" / "content" / "rendered"

    for d in (posts_dir, pages_dir, public_data_dir, app_data_dir, content_index_dir, output_dir / "data"):
        d.mkdir(parents=True, exist_ok=True)
    if not skip_comments:
        comments_dir.mkdir(parents=True, exist_ok=True)

    # Clear previously generated markdown/page chunks so reruns are deterministic
    for existing in list(posts_dir.glob("*.md")) + list(pages_dir.glob("*.md")):
        existing.unlink()
    for existing in list(public_data_dir.glob("page-*.json")):
        existing.unlink()
    if not skip_comments:
        for existing in list(comments_dir.glob("*.json")):
            existing.unlink()

    stats: dict[str, int] = {
        "rewrittenLinks": 0,
        "strippedParams": 0,
        "sanitizedElements": 0,
        "strippedAttrs": 0,
    }
    noindex_set = load_noindex_list(noindex_list_path)
    localizer = ImageLocalizer(
        enabled=download_images,
        albums_dir=albums_dir or (output_dir / "archive" / "Blogger" / "Albums" / "ZorphDark"),
        output_images_dir=output_dir / "public" / "images" / "posts",
    )

    raw_entries = root.findall("atom:entry", NS)
    posts: list[dict[str, Any]] = []
    pages: list[dict[str, Any]] = []
    comments_by_post_id: dict[str, list[dict[str, Any]]] = {}
    drafts_count = 0
    total_comments = 0
    seen_paths: dict[str, int] = {}
    slug_collisions: list[dict[str, str]] = []
    post_id_to_slug: dict[str, str] = {}

    # Pass 1: parse entries
    for entry in raw_entries:
        etype = extract_entry_type(entry)
        if etype == "UNKNOWN":
            continue

        raw_id = entry.findtext("atom:id", "", NS).strip()
        short_id = extract_id_suffix(raw_id)
        published = entry.findtext("atom:published", "", NS).strip()
        updated = entry.findtext("atom:updated", "", NS).strip() or published
        title = entry.findtext("atom:title", "", NS).strip()
        raw_content = entry.findtext("atom:content", "", NS) or ""
        author = parse_author(entry)

        if etype == "COMMENT":
            total_comments += 1
            if skip_comments:
                continue
            parent_ref = entry.findtext("blogger2018:parent", "", NS).strip()
            if not parent_ref:
                thr_el = entry.find("thr:in-reply-to", NS)
                if thr_el is not None:
                    parent_ref = thr_el.attrib.get("ref", "")
            parent_short_id = extract_id_suffix(parent_ref)
            in_reply_to_el = entry.find("blogger2018:inReplyTo", NS)
            in_reply_to = ""
            if in_reply_to_el is not None:
                in_reply_to = (in_reply_to_el.text or "").strip()
            if not parent_short_id:
                continue
            clean_comment = sanitize_html(
                raw_content,
                post_path=f"comment:{short_id}",
                stats=stats,
                localizer=None,
                is_comment=True,
            )
            comments_by_post_id.setdefault(parent_short_id, []).append(
                {
                    "id": short_id,
                    "author": author,
                    "date": published,
                    "contentHtml": clean_comment,
                    "inReplyTo": in_reply_to or None,
                }
            )
            continue

        is_draft = extract_is_draft(entry)
        if is_draft:
            drafts_count += 1

        if not title:
            title = plain_excerpt(raw_content, 60) or "Sin título"

        original_path = extract_original_path(entry, etype, published, title)
        if original_path in seen_paths:
            seen_paths[original_path] += 1
            base, ext = original_path.rsplit(".", 1) if "." in original_path else (original_path, "html")
            dedup_path = f"{base}-{seen_paths[original_path]}.{ext}"
            slug_collisions.append({"original": original_path, "resolved": dedup_path})
            original_path = dedup_path
        else:
            seen_paths[original_path] = 1

        slug = Path(original_path).stem
        year = published[:4] if len(published) >= 4 else "2008"
        month = published[5:7] if len(published) >= 7 else "01"
        if etype == "POST":
            m = re.match(r"^/(\d{4})/(\d{2})/([^/]+)\.html$", original_path)
            if m:
                year, month, slug = m.group(1), m.group(2), m.group(3)

        clean_html = sanitize_html(
            raw_content,
            post_path=original_path,
            stats=stats,
            localizer=localizer,
            is_comment=False,
        )
        wc = count_words(clean_html)
        meta_desc = (
            entry.findtext("blogger2018:metaDescription", "", NS).strip()
            or entry.findtext("atom:summary", "", NS).strip()
        )
        description = plain_excerpt(meta_desc, 160) if meta_desc else plain_excerpt(clean_html, 160)
        labels = extract_labels(entry)
        tag_slugs = [slugify_tag(t) for t in labels]
        tag_objects = [{"name": t, "slug": slugify_tag(t)} for t in labels]

        noindex = False
        if not is_draft:
            if noindex_under_words > 0 and wc < noindex_under_words:
                noindex = True
            if slug in noindex_set or original_path in noindex_set:
                noindex = True

        canonical_url = f"{CANONICAL_ORIGIN}{original_path}"
        item: dict[str, Any] = {
            "id": short_id,
            "title": title,
            "slug": slug,
            "originalPath": original_path,
            "year": int(year),
            "month": month,
            "date": published,
            "updated": updated,
            "author": author,
            "description": description,
            "tags": labels,
            "tagSlugs": tag_slugs,
            "tagObjects": tag_objects,
            "wordCount": wc,
            "draft": is_draft,
            "noindex": noindex,
            "canonicalUrl": canonical_url,
            "contentHtml": clean_html,
        }

        if etype == "POST":
            posts.append(item)
            if short_id:
                post_id_to_slug[short_id] = slug
        else:
            pages.append(item)

    # Sort newest first
    posts.sort(key=lambda p: p["date"], reverse=True)
    pages.sort(key=lambda p: p["slug"])

    # Assign unique comment filenames keyed by post slug (and handle rare duplicate slugs across years)
    used_comment_keys: dict[str, str] = {}
    for p in posts:
        base_key = p["slug"]
        if base_key in used_comment_keys:
            base_key = f"{p['year']}-{p['month']}-{p['slug']}"
        used_comment_keys[base_key] = p["id"]
        p["commentKey"] = base_key

    # Write markdown files + individual content JSON for lazy/SSG route loading
    posts_content_dir = public_data_dir / "posts"
    pages_content_dir = public_data_dir / "pages"
    posts_content_dir.mkdir(parents=True, exist_ok=True)
    pages_content_dir.mkdir(parents=True, exist_ok=True)
    for existing in list(posts_content_dir.glob("*.json")) + list(pages_content_dir.glob("*.json")):
        existing.unlink()

    commented_posts = 0
    exported_comments = 0
    noindex_count = 0

    for idx, p in enumerate(posts):
        if p["noindex"]:
            noindex_count += 1
        frontmatter = {
            "title": p["title"],
            "slug": p["slug"],
            "originalPath": p["originalPath"],
            "year": p["year"],
            "month": p["month"],
            "date": p["date"],
            "updated": p["updated"],
            "description": p["description"],
            "tags": p["tags"],
            "tagSlugs": p["tagSlugs"],
            "wordCount": p["wordCount"],
            "draft": p["draft"],
            "noindex": p["noindex"],
            "canonicalUrl": p["canonicalUrl"],
        }
        md_name = f"{p['year']}-{p['month']}-{p['slug']}.md"
        (posts_dir / md_name).write_text(
            f"---\n{dump_frontmatter(frontmatter)}\n---\n\n{p['contentHtml']}\n",
            encoding="utf-8",
        )

        # Comments
        post_comments = sorted(
            comments_by_post_id.get(p["id"], []),
            key=lambda c: c["date"],
        )
        comment_count = len(post_comments) if not skip_comments else 0
        if not skip_comments and post_comments:
            commented_posts += 1
            exported_comments += len(post_comments)
            (comments_dir / f"{p['commentKey']}.json").write_text(
                json.dumps(post_comments, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )

        # Prev / Next links among published posts (newest first: prev = older, next = newer)
        prev_post = posts[idx + 1] if idx + 1 < len(posts) else None
        next_post = posts[idx - 1] if idx > 0 else None
        post_payload = {
            **frontmatter,
            "author": p["author"],
            "contentHtml": p["contentHtml"],
            "commentKey": p["commentKey"],
            "commentCount": comment_count,
            "prevPost": (
                {"title": prev_post["title"], "originalPath": prev_post["originalPath"]}
                if prev_post
                else None
            ),
            "nextPost": (
                {"title": next_post["title"], "originalPath": next_post["originalPath"]}
                if next_post
                else None
            ),
        }
        (posts_content_dir / f"{p['year']}-{p['month']}-{p['slug']}.json").write_text(
            json.dumps(post_payload, ensure_ascii=False),
            encoding="utf-8",
        )

    for pg in pages:
        frontmatter = {
            "title": pg["title"],
            "slug": pg["slug"],
            "originalPath": pg["originalPath"],
            "year": pg["year"],
            "month": pg["month"],
            "date": pg["date"],
            "updated": pg["updated"],
            "description": pg["description"],
            "tags": pg["tags"],
            "tagSlugs": pg["tagSlugs"],
            "wordCount": pg["wordCount"],
            "draft": pg["draft"],
            "noindex": pg["noindex"],
            "canonicalUrl": pg["canonicalUrl"],
        }
        (pages_dir / f"{pg['slug']}.md").write_text(
            f"---\n{dump_frontmatter(frontmatter)}\n---\n\n{pg['contentHtml']}\n",
            encoding="utf-8",
        )
        page_payload = {
            **frontmatter,
            "author": pg["author"],
            "contentHtml": pg["contentHtml"],
        }
        (pages_content_dir / f"{pg['slug']}.json").write_text(
            json.dumps(page_payload, ensure_ascii=False),
            encoding="utf-8",
        )

    # Published posts only for pagination & feeds
    published_posts = [p for p in posts if not p["draft"]]
    total_posts = len(published_posts)
    total_pages = max(1, (total_posts + PAGE_SIZE - 1) // PAGE_SIZE) if total_posts else 1

    for page_num in range(1, total_pages + 1):
        start = (page_num - 1) * PAGE_SIZE
        chunk = published_posts[start : start + PAGE_SIZE]
        items = []
        for p in chunk:
            excerpt_html, is_truncated = build_excerpt_html(p["contentHtml"], p["wordCount"])
            items.append(
                {
                    "title": p["title"],
                    "slug": p["slug"],
                    "originalPath": p["originalPath"],
                    "date": p["date"],
                    "description": p["description"],
                    "excerptHtml": excerpt_html,
                    "isTruncated": is_truncated,
                    "tags": p["tagObjects"],
                    "wordCount": p["wordCount"],
                }
            )
        (public_data_dir / f"page-{page_num}.json").write_text(
            json.dumps(items, ensure_ascii=False),
            encoding="utf-8",
        )

    (public_data_dir / "pagination.json").write_text(
        json.dumps(
            {
                "totalPages": total_pages,
                "totalPosts": total_posts,
                "pageSize": PAGE_SIZE,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    # Year and Tag summaries for site-index.json (compact: no bodies!)
    year_counts: Counter[int] = Counter()
    tag_map: dict[str, dict[str, Any]] = {}
    compact_posts: list[dict[str, Any]] = []
    for p in published_posts:
        year_counts[p["year"]] += 1
        for t in p["tagObjects"]:
            entry_t = tag_map.setdefault(t["slug"], {"name": t["name"], "slug": t["slug"], "count": 0})
            entry_t["count"] += 1
        compact_posts.append(
            {
                "title": p["title"],
                "slug": p["slug"],
                "originalPath": p["originalPath"],
                "year": p["year"],
                "month": p["month"],
                "date": p["date"],
                "updated": p["updated"],
                "description": p["description"],
                "tags": p["tagObjects"],
                "wordCount": p["wordCount"],
                "noindex": p["noindex"],
                "draft": p["draft"],
            }
        )

    years_list = [
        {"year": y, "count": year_counts[y]} for y in sorted(year_counts.keys(), reverse=True)
    ]
    tags_list = sorted(tag_map.values(), key=lambda t: (-t["count"], t["slug"]))
    compact_pages = [
        {
            "title": pg["title"],
            "slug": pg["slug"],
            "originalPath": pg["originalPath"],
            "date": pg["date"],
            "updated": pg["updated"],
            "description": pg["description"],
            "noindex": pg["noindex"],
            "draft": pg["draft"],
        }
        for pg in pages
        if not pg["draft"]
    ]

    site_index = {
        "canonicalOrigin": CANONICAL_ORIGIN,
        "title": "ZorphDark",
        "description": "...liberando ideas posteriores a esta década",
        "totalPosts": total_posts,
        "totalPages": total_pages,
        "pageSize": PAGE_SIZE,
        "years": years_list,
        "tags": tags_list,
        "pages": compact_pages,
        "posts": compact_posts,
    }
    (public_data_dir / "site-index.json").write_text(
        json.dumps(site_index, ensure_ascii=False),
        encoding="utf-8",
    )
    (app_data_dir / "generated-index.json").write_text(
        json.dumps(site_index, ensure_ascii=False),
        encoding="utf-8",
    )

    # Final regex residue audit over generated Markdown + JSON files
    residue_counts: dict[str, int] = {k: 0 for k in FORBIDDEN_RESIDUE_PATTERNS}
    residue_samples: dict[str, list[str]] = {k: [] for k in FORBIDDEN_RESIDUE_PATTERNS}
    scan_targets = (
        list(posts_dir.glob("*.md"))
        + list(pages_dir.glob("*.md"))
        + list(public_data_dir.glob("page-*.json"))
        + list(posts_content_dir.glob("*.json"))
        + list(pages_content_dir.glob("*.json"))
        + (list(comments_dir.glob("*.json")) if not skip_comments else [])
        + [public_data_dir / "site-index.json", public_data_dir / "pagination.json"]
    )
    for target in scan_targets:
        if not target.exists():
            continue
        content = target.read_text(encoding="utf-8")
        for name, pattern in FORBIDDEN_RESIDUE_PATTERNS.items():
            matches = pattern.findall(content)
            if matches:
                residue_counts[name] += len(matches)
                if len(residue_samples[name]) < 5:
                    residue_samples[name].append(str(target.relative_to(output_dir)))

    manifest = {
        "input": str(input_path),
        "canonicalOrigin": CANONICAL_ORIGIN,
        "totals": {
            "posts": len(posts),
            "publishedPosts": total_posts,
            "pages": len(pages),
            "drafts": drafts_count,
            "commentsFound": total_comments,
            "commentsExported": exported_comments,
            "commentedPosts": commented_posts,
            "commentsSkipped": skip_comments,
            "paginationPages": total_pages,
            "years": len(years_list),
            "tags": len(tags_list),
            "noindexPosts": noindex_count,
        },
        "sanitization": stats,
        "images": {
            "downloadEnabled": download_images,
            "localizedCount": localizer.localized_count,
            "brokenCount": len(localizer.broken_images),
            "brokenImages": localizer.broken_images,
        },
        "slugCollisions": slug_collisions,
        "forbiddenResidues": residue_counts,
        "residueSamples": residue_samples,
    }
    manifest_path = output_dir / "data" / "migration-manifest.json"
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return manifest


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Migrate Blogger XML/Atom export to AnalogJS.")
    parser.add_argument("--input", default="data/blog-export.xml", help="Path to Blogger XML/Atom export.")
    parser.add_argument("--output-dir", default=".", help="Repository output root directory.")
    parser.add_argument("--noindex-under-words", type=int, default=0, help="Mark posts under N words as noindex.")
    parser.add_argument("--noindex-list", default=None, help="Optional file with slugs/paths to mark noindex.")
    parser.add_argument("--skip-comments", action="store_true", help="Exclude legacy Blogger comments.")
    parser.add_argument("--download-images", action="store_true", help="Localize images to public/images/posts/ as WebP.")
    parser.add_argument("--albums-dir", default="archive/Blogger/Albums/ZorphDark", help="Local Blogger albums directory.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    input_path = Path(args.input)
    if not input_path.exists():
        print(f"ERROR: input file not found: {input_path}", file=sys.stderr)
        return 1

    manifest = run_migration(
        input_path=input_path,
        output_dir=Path(args.output_dir),
        noindex_under_words=args.noindex_under_words,
        noindex_list_path=Path(args.noindex_list) if args.noindex_list else None,
        skip_comments=args.skip_comments,
        download_images=args.download_images,
        albums_dir=Path(args.albums_dir),
    )

    residues = manifest["forbiddenResidues"]
    total_residues = sum(residues.values())
    print(json.dumps(manifest["totals"], indent=2))
    print("Forbidden residues:", json.dumps(residues))
    if total_residues > 0:
        print("ERROR: forbidden legacy residues detected in generated files!", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
