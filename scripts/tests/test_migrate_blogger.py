"""Unit tests for the deterministic Blogger migration pipeline."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from defusedxml.common import EntitiesForbidden

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import migrate_blogger as mb  # noqa: E402


CLASSIC_XML = """<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"
      xmlns:app="http://www.w3.org/2007/app"
      xmlns:thr="http://purl.org/syndication/thread/1.0">
  <entry>
    <id>tag:blogger.com,1999:blog-1.post-101</id>
    <published>2020-05-10T12:00:00Z</published>
    <updated>2020-05-11T12:00:00Z</updated>
    <category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#post"/>
    <category scheme="http://www.blogger.com/atom/ns#" term="Ciencia Ficción"/>
    <category scheme="http://www.blogger.com/atom/ns#" term="Opinión"/>
    <title>Mi entrada de prueba</title>
    <link rel="alternate" type="text/html" href="http://zorphdark.blogspot.com/2020/05/mi-entrada.html"/>
    <author><name>ZorphDark</name></author>
    <content type="html"><![CDATA[
      <script>alert('xss')</script>
      <style>.bad { color: red; }</style>
      <blockquote>Cita importante</blockquote>
      <div class="cite-author">- <a href="http://es.wikipedia.org/wiki/Isaac_Asimov" target="_blank">Asimov</a></div>
      <p style="color:red" onclick="boom()"><font color="blue">Hola</font> visita <a href="http://zorphdark.blogspot.com/2019/01/otra.html?m=1">esta entrada</a> y <a href="http://www.zorphdark.com/p/me.html?showComment=123#c1">contacto</a>.</p>
      <img src="http://bp.blogspot.com/img/test.jpg" alt="Foto" width="400" height="300"/>
      <a href="http://feeds.feedburner.com/zorphdark"><img src="http://img1.blogblog.com/img/icon_feed12.png" alt="RSS"/></a>
    ]]></content>
  </entry>
  <entry>
    <id>tag:blogger.com,1999:blog-1.post-102</id>
    <published>2021-02-01T12:00:00Z</published>
    <updated>2021-02-01T12:00:00Z</updated>
    <category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#post"/>
    <title>Borrador secreto</title>
    <app:control><app:draft>yes</app:draft></app:control>
    <content type="html">&lt;p&gt;No publicar&lt;/p&gt;</content>
  </entry>
  <entry>
    <id>tag:blogger.com,1999:blog-1.post-103</id>
    <published>2022-03-15T12:00:00Z</published>
    <updated>2022-03-15T12:00:00Z</updated>
    <category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#page"/>
    <title>Acerca de</title>
    <link rel="alternate" type="text/html" href="https://www.zorphdark.com/p/acerca.html"/>
    <content type="html">&lt;p&gt;Página estática de ejemplo.&lt;/p&gt;</content>
  </entry>
  <entry>
    <id>tag:blogger.com,1999:blog-1.post-901</id>
    <published>2020-05-12T12:00:00Z</published>
    <updated>2020-05-12T12:00:00Z</updated>
    <category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#comment"/>
    <thr:in-reply-to ref="tag:blogger.com,1999:blog-1.post-101"/>
    <author><name>Lector</name></author>
    <content type="html">&lt;p&gt;Buen artículo.&lt;/p&gt;</content>
  </entry>
</feed>
"""


def test_slugify_tag_normalizes_spanish_diacritics() -> None:
    assert mb.slugify_tag("Ciencia Ficción") == "ciencia-ficcion"
    assert mb.slugify_tag("Opinión") == "opinion"
    assert mb.slugify_tag("  frases y citas  ") == "frases-y-citas"


def test_xxe_payload_is_rejected(tmp_path: Path) -> None:
    xxe_file = tmp_path / "xxe.xml"
    xxe_file.write_text(
        """<?xml version="1.0"?>
<!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
<feed xmlns="http://www.w3.org/2005/Atom"><title>&xxe;</title></feed>""",
        encoding="utf-8",
    )
    with pytest.raises(EntitiesForbidden):
        mb.run_migration(input_path=xxe_file, output_dir=tmp_path)


def test_classic_schema_sanitizes_rewrites_and_chunks(tmp_path: Path) -> None:
    xml_file = tmp_path / "export.xml"
    xml_file.write_text(CLASSIC_XML, encoding="utf-8")

    manifest = mb.run_migration(
        input_path=xml_file,
        output_dir=tmp_path,
        noindex_under_words=50,
    )

    assert manifest["totals"]["publishedPosts"] == 1
    assert manifest["totals"]["drafts"] == 1
    assert manifest["totals"]["pages"] == 1
    assert manifest["totals"]["commentsExported"] == 1
    assert manifest["totals"]["noindexPosts"] == 1
    assert sum(manifest["forbiddenResidues"].values()) == 0

    post_md = (tmp_path / "src/content/posts/2020-05-mi-entrada.md").read_text(encoding="utf-8")
    assert "originalPath: /2020/05/mi-entrada.html" in post_md
    assert "noindex: true" in post_md
    assert "<script" not in post_md
    assert "<style" not in post_md
    assert "onclick=" not in post_md
    assert 'style="' not in post_md
    assert "<font" not in post_md
    assert "?m=1" not in post_md
    assert "showComment=" not in post_md
    assert "zorphdark.blogspot.com" not in post_md
    assert "http://" not in post_md
    assert "https://es.wikipedia.org/wiki/Isaac_Asimov" in post_md
    assert 'rel="noopener noreferrer"' in post_md
    assert 'loading="lazy"' in post_md
    assert 'decoding="async"' in post_md
    assert '<div class="cite-author">' in post_md
    assert "icon_feed12.png" not in post_md

    # Paginated chunks
    page1 = json.loads((tmp_path / "public/data/page-1.json").read_text(encoding="utf-8"))
    assert len(page1) == 1
    assert page1[0]["originalPath"] == "/2020/05/mi-entrada.html"
    assert page1[0]["tags"] == [
        {"name": "Ciencia Ficción", "slug": "ciencia-ficcion"},
        {"name": "Opinión", "slug": "opinion"},
    ]

    # Comments exported
    comments = json.loads((tmp_path / "public/data/comments/mi-entrada.json").read_text(encoding="utf-8"))
    assert len(comments) == 1
    assert comments[0]["author"] == "Lector"


def test_skip_comments_and_noindex_list(tmp_path: Path) -> None:
    xml_file = tmp_path / "export.xml"
    xml_file.write_text(CLASSIC_XML, encoding="utf-8")
    noindex_file = tmp_path / "noindex.txt"
    noindex_file.write_text("/2020/05/mi-entrada.html\n", encoding="utf-8")

    manifest = mb.run_migration(
        input_path=xml_file,
        output_dir=tmp_path,
        noindex_list_path=noindex_file,
        skip_comments=True,
    )

    assert manifest["totals"]["commentsSkipped"] is True
    assert manifest["totals"]["commentsExported"] == 0
    assert manifest["totals"]["noindexPosts"] == 1
    assert not (tmp_path / "public/data/comments").exists()
