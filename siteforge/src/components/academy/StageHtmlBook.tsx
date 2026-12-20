"use client";

import { useEffect } from "react";

/**
 * Designed HTML book inline (no iframe) — desktop layout matches
 * ספר-קורס-בוטים.html: dark full-bleed + ~900px main column.
 */
export function StageHtmlBook({
  styles,
  html,
}: {
  styles: string;
  html: string;
}) {
  useEffect(() => {
    document
      .querySelectorAll('script[data-sf-book-quiz="1"]')
      .forEach((n) => n.remove());
    const s = document.createElement("script");
    s.src = `/academy/book/book-quiz.js?v=${Date.now()}`;
    s.defer = true;
    s.dataset.sfBookQuiz = "1";
    document.body.appendChild(s);
    return () => {
      s.remove();
    };
  }, [html]);

  const extra = `
.sf-html-book .shell,
.sf-html-book .rail,
.sf-html-book .sf-back,
.sf-html-book .tocbtn { display: none !important; }
.sf-html-book .mcq-host { margin-top: 1.5rem; }

.sf-book-world {
  position: relative;
  width: 100%;
  min-height: 70vh;
  padding: 0 0 48px;
  overflow: visible;
  isolation: isolate;
  background: #0E0A08;
  color-scheme: dark;
}
.sf-book-world::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background:
    radial-gradient(closest-side at 85% 8%, rgba(238,138,78,.18), transparent 70%),
    radial-gradient(ellipse 40% 60% at 0% 40%, rgba(238,138,78,.08), transparent 65%);
}
.sf-html-book {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: 100%;
  max-width: 900px;
  margin-left: auto !important;
  margin-right: auto !important;
  padding-inline: 32px;
  background: transparent !important;
  font: 17px/1.75 Heebo, Arial, sans-serif;
  color: #F3ECE4;
}
.sf-html-book .stage {
  margin: 0 !important;
  background: #15100D !important;
  border: 1px solid #33261D !important;
  border-radius: 20px !important;
  padding: 30px 32px !important;
}
.sf-html-book .stage h2 {
  margin: 4px 0 0 !important;
  font-size: 27px !important;
  line-height: 1.3 !important;
}
.sf-html-book .num {
  width: 60px !important;
  height: 60px !important;
  font-size: 24px !important;
  border-radius: 16px !important;
}
@media (max-width: 900px) {
  .sf-html-book {
    padding-inline: 16px;
  }
  .sf-html-book .stage {
    padding: 20px 16px !important;
    border-radius: 16px !important;
  }
  .sf-html-book .num {
    width: 48px !important;
    height: 48px !important;
    font-size: 20px !important;
  }
  .sf-html-book .stage h2 {
    font-size: 22px !important;
  }
}
`;

  return (
    <div className="sf-book-world" dir="rtl">
      <style dangerouslySetInnerHTML={{ __html: `${styles}\n${extra}` }} />
      <div
        className="sf-html-book"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
