import { useState } from "react";
import { Check, RotateCcw, BookOpen, Loader2, ChevronRight, X } from "lucide-react";

const INK = "#2B2A28";
const PAPER = "#F6F1E7";
const ACCENT = "#A8462E";
const ACCENT_DEEP = "#7A2F1D";
const LINE = "#D9CFB8";

export default function QuizMaker() {
  const [stage, setStage] = useState("input"); // input | loading | quiz | results
  const [notesText, setNotesText] = useState("");
  const [images, setImages] = useState([]); // {dataUrl, mediaType}
  const [numQuestions, setNumQuestions] = useState(8);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [error, setError] = useState("");

  function handleFiles(fileList) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).slice(0, Math.max(0, 6 - images.length));
    files.forEach((file) => {
      if (!file.type || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        const mediaType = file.type;
        setImages((prev) => (prev.length >= 6 ? prev : [...prev, { dataUrl, mediaType }]));
      };
      reader.onerror = () => setError("Couldn't read that photo. Try a different one.");
      reader.readAsDataURL(file);
    });
  }

  function removeImage(i) {
    setImages((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function generateQuiz() {
    setError("");
    if (!notesText.trim() && images.length === 0) {
      setError("Add some notes or at least one photo first.");
      return;
    }
    setStage("loading");

    try {
      const content = [];
      if (notesText.trim()) {
        content.push({ type: "text", text: `Study material (text):\n${notesText.trim()}` });
      }
      images.forEach((img) => {
        const base64 = img.dataUrl.split(",")[1];
        content.push({
          type: "image",
          source: { type: "base64", media_type: img.mediaType, data: base64 },
        });
      });
      content.push({
        type: "text",
        text: `Based only on the study material above (text and/or images), write exactly ${numQuestions} multiple-choice questions that test understanding of it.

Rules:
- Each question has exactly 4 options.
- Exactly one option is correct.
- Vary which letter is correct across questions; don't always put the answer first.
- Questions should cover distinct points from the material, not repeat the same fact.
- Keep question and option text concise.
- correctIndex is 0-based (0,1,2,3).

Respond with ONLY raw JSON, no markdown fences, no preamble, matching exactly this shape:
{"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0}]}`,
      });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 4000,
          messages: [{ role: "user", content }],
        }),
      });

      if (!response.ok) throw new Error("Request failed");
      const data = await response.json();
      const text = data.content
        .map((b) => (b.type === "text" ? b.text : ""))
        .filter(Boolean)
        .join("\n");
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);

      if (!parsed.questions || !parsed.questions.length) {
        throw new Error("No questions generated");
      }

      setQuestions(parsed.questions);
      setAnswers(new Array(parsed.questions.length).fill(null));
      setCurrent(0);
      setStage("quiz");
    } catch (e) {
      console.error(e);
      setError("Couldn't generate questions from that material. Try adding more detail.");
      setStage("input");
    }
  }

  function selectAnswer(optionIndex) {
    if (answers[current] !== null) return;
    const next = [...answers];
    next[current] = optionIndex;
    setAnswers(next);
  }

  function goNext() {
    if (current < questions.length - 1) {
      setCurrent(current + 1);
    } else {
      setStage("results");
    }
  }

  function reset() {
    setStage("input");
    setNotesText("");
    setImages([]);
    setQuestions([]);
    setAnswers([]);
    setCurrent(0);
    setError("");
  }

  function retakeSame() {
    setAnswers(new Array(questions.length).fill(null));
    setCurrent(0);
    setStage("quiz");
  }

  const score = answers.filter((a, i) => a === questions[i]?.correctIndex).length;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: PAPER,
        color: INK,
        fontFamily: "'Iowan Old Style', 'Palatino Linotype', Georgia, serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "32px 16px",
      }}
    >
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform: translateY(6px); } to { opacity:1; transform: translateY(0); } }
        .fade-in { animation: fadeUp 0.35s ease-out; }
        button { font-family: inherit; }
        .opt-btn:focus-visible, .gen-btn:focus-visible {
          outline: 2px solid ${ACCENT_DEEP}; outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .fade-in { animation: none; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div style={{ width: "100%", maxWidth: 560 }}>
        <header style={{ marginBottom: 28, display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: 28, lineHeight: 1 }}>✎</span>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "-0.01em",
              margin: 0,
              fontFamily: "'Iowan Old Style', Georgia, serif",
            }}
          >
            Margin Notes
          </h1>
          <span style={{ fontSize: 13, color: "#8B8470", marginLeft: "auto", fontStyle: "italic" }}>
            turn your notes into a quiz
          </span>
        </header>

        {stage === "input" && (
          <div className="fade-in">
            <label style={{ display: "block", fontSize: 13, color: "#8B8470", marginBottom: 6, letterSpacing: "0.02em" }}>
              PASTE NOTES OR KEY POINTS
            </label>
            <textarea
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="e.g. Mitosis has four phases: prophase, metaphase, anaphase, telophase. During prophase, chromatin condenses into chromosomes..."
              rows={7}
              style={{
                width: "100%",
                background: "#FFFDF8",
                border: `1px solid ${LINE}`,
                borderRadius: 4,
                padding: 14,
                fontSize: 15,
                color: INK,
                resize: "vertical",
                boxSizing: "border-box",
                fontFamily: "inherit",
                lineHeight: 1.5,
              }}
            />

            <div style={{ marginTop: 18 }}>
              <label style={{ display: "block", fontSize: 13, color: "#8B8470", marginBottom: 6, letterSpacing: "0.02em" }}>
                OR ADD PHOTOS OF YOUR MATERIAL
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={images.length >= 6}
                onChange={(e) => handleFiles(e.target.files)}
              />
              {images.length >= 6 && (
                <p style={{ fontSize: 12, color: "#8B8470", marginTop: 4 }}>Up to 6 photos.</p>
              )}

              {images.length > 0 && (
                <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                  {images.map((img, i) => (
                    <div key={i} style={{ position: "relative", width: 64, height: 64 }}>
                      <img
                        src={img.dataUrl}
                        alt=""
                        style={{
                          width: 64,
                          height: 64,
                          objectFit: "cover",
                          borderRadius: 4,
                          border: `1px solid ${LINE}`,
                        }}
                      />
                      <button
                        onClick={() => removeImage(i)}
                        aria-label="Remove photo"
                        style={{
                          position: "absolute",
                          top: -6,
                          right: -6,
                          background: INK,
                          color: PAPER,
                          border: "none",
                          borderRadius: "50%",
                          width: 20,
                          height: 20,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 12 }}>
              <label style={{ fontSize: 13, color: "#8B8470" }}>Questions:</label>
              <input
                type="range"
                min={4}
                max={15}
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
                style={{ flex: 1, accentColor: ACCENT }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, width: 24, textAlign: "right" }}>{numQuestions}</span>
            </div>

            {error && (
              <p style={{ color: ACCENT_DEEP, fontSize: 14, marginTop: 14 }}>{error}</p>
            )}

            <button
              className="gen-btn"
              onClick={generateQuiz}
              style={{
                marginTop: 22,
                width: "100%",
                background: ACCENT,
                color: PAPER,
                border: "none",
                borderRadius: 4,
                padding: "14px 0",
                fontSize: 16,
                fontWeight: 700,
                cursor: "pointer",
                letterSpacing: "0.01em",
              }}
            >
              Generate quiz
            </button>
          </div>
        )}

        {stage === "loading" && (
          <div
            className="fade-in"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
              padding: "60px 0",
              color: "#8B8470",
            }}
          >
            <Loader2 size={28} style={{ animation: "spin 1s linear infinite" }} />
            <p style={{ fontSize: 15 }}>Reading your material and writing questions…</p>
          </div>
        )}

        {stage === "quiz" && questions.length > 0 && (
          <div className="fade-in" key={current}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#8B8470", marginBottom: 10 }}>
              <span>Question {current + 1} of {questions.length}</span>
              <span>{score} correct so far</span>
            </div>
            <div style={{ height: 4, background: LINE, borderRadius: 2, marginBottom: 22 }}>
              <div
                style={{
                  height: 4,
                  width: `${((current) / questions.length) * 100}%`,
                  background: ACCENT,
                  borderRadius: 2,
                  transition: "width 0.3s ease",
                }}
              />
            </div>

            <h2 style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.4, marginBottom: 18 }}>
              {questions[current].question}
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {questions[current].options.map((opt, i) => {
                const picked = answers[current];
                const isCorrect = i === questions[current].correctIndex;
                const isPicked = picked === i;
                let bg = "#FFFDF8";
                let border = LINE;
                let textColor = INK;
                if (picked !== null) {
                  if (isCorrect) {
                    bg = "#EAF2E3";
                    border = "#5F7A45";
                  } else if (isPicked) {
                    bg = "#F5E4DD";
                    border = ACCENT_DEEP;
                  }
                }
                return (
                  <button
                    key={i}
                    className="opt-btn"
                    onClick={() => selectAnswer(i)}
                    disabled={picked !== null}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      textAlign: "left",
                      background: bg,
                      border: `1px solid ${border}`,
                      borderRadius: 4,
                      padding: "13px 14px",
                      fontSize: 15,
                      color: textColor,
                      cursor: picked === null ? "pointer" : "default",
                    }}
                  >
                    <span
                      style={{
                        flexShrink: 0,
                        width: 22,
                        height: 22,
                        borderRadius: "50%",
                        border: `1px solid ${picked !== null && isCorrect ? "#5F7A45" : LINE}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12,
                      }}
                    >
                      {picked !== null && isCorrect ? <Check size={13} color="#5F7A45" /> : String.fromCharCode(65 + i)}
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {answers[current] !== null && (
              <button
                className="gen-btn fade-in"
                onClick={goNext}
                style={{
                  marginTop: 20,
                  width: "100%",
                  background: INK,
                  color: PAPER,
                  border: "none",
                  borderRadius: 4,
                  padding: "13px 0",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                {current < questions.length - 1 ? "Next question" : "See results"}
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        )}

        {stage === "results" && (
          <div className="fade-in" style={{ textAlign: "center", padding: "20px 0" }}>
            <BookOpen size={30} color={ACCENT} style={{ marginBottom: 10 }} />
            <p style={{ fontSize: 14, color: "#8B8470", marginBottom: 4 }}>You scored</p>
            <p style={{ fontSize: 48, fontWeight: 700, margin: "0 0 4px", color: INK }}>
              {score}<span style={{ fontSize: 24, color: "#8B8470" }}> / {questions.length}</span>
            </p>
            <p style={{ fontSize: 15, color: "#8B8470", marginBottom: 28 }}>
              {questions.length - score === 0
                ? "Every answer correct — nice work."
                : `${questions.length - score} to review below.`}
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 14, textAlign: "left", marginBottom: 28 }}>
              {questions.map((q, i) => {
                const correct = answers[i] === q.correctIndex;
                return (
                  <div
                    key={i}
                    style={{
                      border: `1px solid ${LINE}`,
                      borderLeft: `4px solid ${correct ? "#5F7A45" : ACCENT_DEEP}`,
                      borderRadius: 4,
                      padding: "12px 14px",
                      background: "#FFFDF8",
                    }}
                  >
                    <p style={{ fontSize: 14, fontWeight: 700, margin: "0 0 6px" }}>{i + 1}. {q.question}</p>
                    <p style={{ fontSize: 13, margin: 0, color: correct ? "#5F7A45" : ACCENT_DEEP }}>
                      Correct answer: {q.options[q.correctIndex]}
                    </p>
                    {!correct && answers[i] !== null && (
                      <p style={{ fontSize: 13, margin: "2px 0 0", color: "#8B8470" }}>
                        You chose: {q.options[answers[i]]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={retakeSame}
                style={{
                  flex: 1,
                  background: "transparent",
                  border: `1px solid ${INK}`,
                  borderRadius: 4,
                  padding: "12px 0",
                  fontSize: 14,
                  fontWeight: 700,
                  color: INK,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <RotateCcw size={14} /> Retake
              </button>
              <button
                onClick={reset}
                style={{
                  flex: 1,
                  background: ACCENT,
                  border: "none",
                  borderRadius: 4,
                  padding: "12px 0",
                  fontSize: 14,
                  fontWeight: 700,
                  color: PAPER,
                  cursor: "pointer",
                }}
              >
                New material
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
