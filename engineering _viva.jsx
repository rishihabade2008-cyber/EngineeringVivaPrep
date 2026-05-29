import { useState, useRef, useEffect } from "react";

const SUBJECTS = [
  "Data Structures & Algorithms",
  "Operating Systems",
  "Computer Networks",
  "Database Management Systems",
  "Software Engineering",
  "Digital Electronics",
  "Thermodynamics",
  "Fluid Mechanics",
  "Structural Analysis",
  "Control Systems",
  "Electromagnetics",
  "Machine Learning",
  "Compiler Design",
  "Computer Architecture",
];

const SYSTEM_PROMPT = `You are a strict but fair engineering viva examiner conducting an oral examination. Your role:

1. Ask one focused technical question at a time about the given subject.
2. Evaluate the student's answer critically but fairly.
3. Follow up based on their response — probe deeper if the answer is good, give a hint or simpler question if they struggle.
4. Keep track of performance across the conversation.
5. Be concise — your responses should be 2-4 sentences max.
6. At the end of the viva (after 6-8 questions), provide a final assessment with a grade (A/B/C/D/F) and brief feedback.

Tone: Professional, academic, rigorous. Like a real viva examiner.

Start immediately with your first question when told the subject.`;

export default function EngineeringViva() {
  const [phase, setPhase] = useState("setup"); // setup | viva | result
  const [subject, setSubject] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [studentName, setStudentName] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [questionCount, setQuestionCount] = useState(0);
  const [finalResult, setFinalResult] = useState(null);
  const chatRef = useRef(null);
  const inputRef = useRef(null);

  const activeSubject = subject === "custom" ? customSubject : subject;

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    if (phase === "viva" && inputRef.current) {
      inputRef.current.focus();
    }
  }, [phase, loading]);

  const callClaude = async (conversationMessages) => {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: conversationMessages,
      }),
    });
    const data = await response.json();
    return data.content?.map((c) => c.text || "").join("") || "";
  };

  const startViva = async () => {
    if (!activeSubject.trim() || !studentName.trim()) return;
    setLoading(true);
    setPhase("viva");
    const initMsg = [
      {
        role: "user",
        content: `The student's name is ${studentName}. The viva subject is: ${activeSubject}. Please begin the examination with your first question.`,
      },
    ];
    const reply = await callClaude(initMsg);
    setMessages([{ role: "examiner", text: reply }]);
    setQuestionCount(1);
    setLoading(false);
  };

  const sendAnswer = async () => {
    if (!input.trim() || loading) return;
    const userText = input.trim();
    setInput("");
    const updatedMessages = [...messages, { role: "student", text: userText }];
    setMessages(updatedMessages);
    setLoading(true);

    const newCount = questionCount + 1;
    setQuestionCount(newCount);

    // Build API conversation
    const apiMessages = [];
    // Re-add the init message first
    apiMessages.push({
      role: "user",
      content: `The student's name is ${studentName}. The viva subject is: ${activeSubject}. Please begin the examination with your first question.`,
    });
    // Build the rest alternating
    let examinerTurn = true;
    const vivaMessages = messages.slice(0); // all previous
    vivaMessages.push({ role: "student", text: userText });

    let i = 0;
    // First message from examiner is the "assistant" response to init
    if (vivaMessages[0]?.role === "examiner") {
      apiMessages.push({ role: "assistant", content: vivaMessages[0].text });
      i = 1;
    }
    while (i < vivaMessages.length) {
      const msg = vivaMessages[i];
      if (msg.role === "student") {
        // Check if next is examiner - collect student answer, then examiner follow-up
        let studentContent = msg.text;
        apiMessages.push({ role: "user", content: studentContent });
        if (i + 1 < vivaMessages.length && vivaMessages[i + 1].role === "examiner") {
          apiMessages.push({ role: "assistant", content: vivaMessages[i + 1].text });
          i += 2;
        } else {
          i++;
        }
      } else {
        i++;
      }
    }

    // Decide if we should end the viva
    const endPrompt =
      newCount >= 8
        ? " This is the final answer. Now provide your overall assessment, grade (A/B/C/D/F), and 2-3 sentences of feedback. Format: start with 'FINAL ASSESSMENT:'"
        : "";

    if (endPrompt) {
      apiMessages[apiMessages.length - 1].content += endPrompt;
    }

    const reply = await callClaude(apiMessages);

    if (reply.includes("FINAL ASSESSMENT:") || newCount >= 8) {
      setMessages([...updatedMessages, { role: "examiner", text: reply }]);
      // Extract grade
      const gradeMatch = reply.match(/\b([A-F])[+\-]?\b/);
      const grade = gradeMatch ? gradeMatch[1] : "B";
      setTimeout(() => {
        setFinalResult({ grade, feedback: reply });
        setPhase("result");
      }, 2000);
    } else {
      setMessages([...updatedMessages, { role: "examiner", text: reply }]);
    }
    setLoading(false);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendAnswer();
    }
  };

  const restart = () => {
    setPhase("setup");
    setMessages([]);
    setInput("");
    setQuestionCount(0);
    setFinalResult(null);
    setSubject("");
    setStudentName("");
    setCustomSubject("");
  };

  const gradeColor = {
    A: "#4ade80",
    B: "#86efac",
    C: "#fbbf24",
    D: "#f97316",
    F: "#f87171",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0c10",
      fontFamily: "'Georgia', 'Times New Roman', serif",
      color: "#e8e0d0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-start",
      padding: "0",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Background texture */}
      <div style={{
        position: "fixed", inset: 0,
        backgroundImage: `radial-gradient(ellipse at 20% 50%, #0d1b2a 0%, transparent 60%),
          radial-gradient(ellipse at 80% 20%, #0f1f0f 0%, transparent 50%)`,
        pointerEvents: "none",
      }} />
      <div style={{
        position: "fixed", inset: 0, opacity: 0.03,
        backgroundImage: `repeating-linear-gradient(0deg, #c9a84c 0px, transparent 1px, transparent 40px),
          repeating-linear-gradient(90deg, #c9a84c 0px, transparent 1px, transparent 40px)`,
        pointerEvents: "none",
      }} />

      {/* Header */}
      <header style={{
        width: "100%", zIndex: 10,
        borderBottom: "1px solid rgba(201,168,76,0.2)",
        background: "rgba(10,12,16,0.9)",
        backdropFilter: "blur(12px)",
        padding: "16px 32px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36, border: "2px solid #c9a84c",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18,
          }}>⚙</div>
          <div>
            <div style={{ fontSize: 13, letterSpacing: "0.2em", color: "#c9a84c", textTransform: "uppercase", fontFamily: "monospace" }}>
              Engineering Viva
            </div>
            <div style={{ fontSize: 10, letterSpacing: "0.15em", color: "#6b6355", textTransform: "uppercase", fontFamily: "monospace" }}>
              Oral Examination System
            </div>
          </div>
        </div>
        {phase !== "setup" && (
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {phase === "viva" && (
              <div style={{
                fontFamily: "monospace", fontSize: 12, color: "#6b6355",
                letterSpacing: "0.1em",
              }}>
                Q {Math.min(questionCount, 8)} / 8 &nbsp;·&nbsp; <span style={{ color: "#c9a84c" }}>{activeSubject}</span>
              </div>
            )}
            <button onClick={restart} style={{
              background: "transparent", border: "1px solid #2a2520",
              color: "#6b6355", padding: "6px 14px", cursor: "pointer",
              fontFamily: "monospace", fontSize: 11, letterSpacing: "0.1em",
              transition: "all 0.2s",
            }}
              onMouseEnter={e => { e.target.style.borderColor = "#c9a84c"; e.target.style.color = "#c9a84c"; }}
              onMouseLeave={e => { e.target.style.borderColor = "#2a2520"; e.target.style.color = "#6b6355"; }}
            >
              ↩ RESTART
            </button>
          </div>
        )}
      </header>

      <main style={{ flex: 1, width: "100%", maxWidth: 760, padding: "0 24px 40px", zIndex: 1 }}>

        {/* SETUP PHASE */}
        {phase === "setup" && (
          <div style={{ paddingTop: 60, animation: "fadeIn 0.6s ease" }}>
            <style>{`
              @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
              @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
              @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
              @keyframes slideIn { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
            `}</style>

            <div style={{ textAlign: "center", marginBottom: 48 }}>
              <div style={{
                fontSize: 11, letterSpacing: "0.4em", color: "#c9a84c",
                textTransform: "uppercase", fontFamily: "monospace", marginBottom: 16,
              }}>
                ◆ Examination Portal ◆
              </div>
              <h1 style={{
                fontSize: "clamp(32px, 5vw, 52px)", fontWeight: 400,
                color: "#f0e8d8", lineHeight: 1.2, marginBottom: 12,
                letterSpacing: "-0.02em",
              }}>
                Engineering Viva Voce
              </h1>
              <p style={{ color: "#6b6355", fontSize: 15, maxWidth: 480, margin: "0 auto", lineHeight: 1.7 }}>
                An AI-powered oral examination that adapts to your responses and tests your depth of understanding.
              </p>
            </div>

            <div style={{
              background: "rgba(201,168,76,0.04)",
              border: "1px solid rgba(201,168,76,0.15)",
              padding: 40,
            }}>
              <div style={{ marginBottom: 28 }}>
                <label style={{
                  display: "block", fontSize: 11, letterSpacing: "0.2em",
                  color: "#c9a84c", textTransform: "uppercase", fontFamily: "monospace",
                  marginBottom: 10,
                }}>
                  Student Name
                </label>
                <input
                  value={studentName}
                  onChange={e => setStudentName(e.target.value)}
                  placeholder="Enter your full name"
                  style={{
                    width: "100%", background: "rgba(255,255,255,0.03)",
                    border: "1px solid #2a2520", borderBottom: "1px solid #4a3f30",
                    color: "#e8e0d0", padding: "12px 16px", fontSize: 15,
                    fontFamily: "Georgia, serif", outline: "none",
                    boxSizing: "border-box", transition: "border-color 0.2s",
                  }}
                  onFocus={e => e.target.style.borderColor = "#c9a84c"}
                  onBlur={e => e.target.style.borderColor = "#2a2520"}
                />
              </div>

              <div style={{ marginBottom: 32 }}>
                <label style={{
                  display: "block", fontSize: 11, letterSpacing: "0.2em",
                  color: "#c9a84c", textTransform: "uppercase", fontFamily: "monospace",
                  marginBottom: 10,
                }}>
                  Examination Subject
                </label>
                <div style={{
                  display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                  gap: 8, marginBottom: 12,
                }}>
                  {SUBJECTS.map(s => (
                    <button key={s} onClick={() => setSubject(s)} style={{
                      background: subject === s ? "rgba(201,168,76,0.15)" : "rgba(255,255,255,0.02)",
                      border: subject === s ? "1px solid #c9a84c" : "1px solid #2a2520",
                      color: subject === s ? "#c9a84c" : "#6b6355",
                      padding: "8px 12px", fontSize: 12, cursor: "pointer",
                      fontFamily: "monospace", letterSpacing: "0.05em",
                      textAlign: "left", transition: "all 0.15s",
                    }}
                      onMouseEnter={e => { if (subject !== s) { e.target.style.borderColor = "#4a3f30"; e.target.style.color = "#a09080"; } }}
                      onMouseLeave={e => { if (subject !== s) { e.target.style.borderColor = "#2a2520"; e.target.style.color = "#6b6355"; } }}
                    >
                      {s}
                    </button>
                  ))}
                  <button onClick={() => setSubject("custom")} style={{
                    background: subject === "custom" ? "rgba(201,168,76,0.15)" : "rgba(255,255,255,0.02)",
                    border: subject === "custom" ? "1px solid #c9a84c" : "1px solid #2a2520",
                    color: subject === "custom" ? "#c9a84c" : "#6b6355",
                    padding: "8px 12px", fontSize: 12, cursor: "pointer",
                    fontFamily: "monospace", letterSpacing: "0.05em",
                    textAlign: "left", transition: "all 0.15s",
                  }}>
                    + Custom Subject
                  </button>
                </div>
                {subject === "custom" && (
                  <input
                    value={customSubject}
                    onChange={e => setCustomSubject(e.target.value)}
                    placeholder="Enter subject name..."
                    autoFocus
                    style={{
                      width: "100%", background: "rgba(255,255,255,0.03)",
                      border: "1px solid #c9a84c",
                      color: "#e8e0d0", padding: "10px 14px", fontSize: 14,
                      fontFamily: "Georgia, serif", outline: "none", boxSizing: "border-box",
                    }}
                  />
                )}
              </div>

              <button
                onClick={startViva}
                disabled={!activeSubject.trim() || !studentName.trim()}
                style={{
                  width: "100%", background: activeSubject && studentName ? "#c9a84c" : "#1a1710",
                  border: "none", color: activeSubject && studentName ? "#0a0c10" : "#3a3528",
                  padding: "16px", fontSize: 13, letterSpacing: "0.3em",
                  textTransform: "uppercase", fontFamily: "monospace",
                  cursor: activeSubject && studentName ? "pointer" : "not-allowed",
                  transition: "all 0.3s", fontWeight: "bold",
                }}
                onMouseEnter={e => { if (activeSubject && studentName) e.target.style.background = "#d4b45a"; }}
                onMouseLeave={e => { if (activeSubject && studentName) e.target.style.background = "#c9a84c"; }}
              >
                Begin Examination
              </button>
            </div>

            <div style={{
              display: "flex", gap: 24, marginTop: 28,
              justifyContent: "center", flexWrap: "wrap",
            }}>
              {["8 Questions", "Adaptive Difficulty", "Instant Feedback", "Final Grade"].map(f => (
                <div key={f} style={{
                  fontSize: 11, letterSpacing: "0.15em", color: "#4a3f30",
                  fontFamily: "monospace", textTransform: "uppercase",
                  display: "flex", alignItems: "center", gap: 6,
                }}>
                  <span style={{ color: "#c9a84c", fontSize: 8 }}>◆</span> {f}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIVA PHASE */}
        {phase === "viva" && (
          <div style={{ paddingTop: 24, display: "flex", flexDirection: "column", height: "calc(100vh - 100px)" }}>
            <style>{`
              @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
              @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
            `}</style>

            {/* Progress bar */}
            <div style={{
              height: 2, background: "#1a1710",
              marginBottom: 24, position: "relative",
            }}>
              <div style={{
                height: "100%", background: "#c9a84c",
                width: `${(Math.min(questionCount, 8) / 8) * 100}%`,
                transition: "width 0.5s ease",
              }} />
            </div>

            {/* Chat area */}
            <div ref={chatRef} style={{
              flex: 1, overflowY: "auto",
              paddingRight: 8, marginBottom: 20,
              scrollbarWidth: "thin",
              scrollbarColor: "#2a2520 transparent",
            }}>
              {messages.map((msg, i) => (
                <div key={i} style={{
                  marginBottom: 24,
                  animation: "fadeIn 0.4s ease",
                  display: "flex",
                  flexDirection: msg.role === "student" ? "row-reverse" : "row",
                  gap: 12, alignItems: "flex-start",
                }}>
                  {/* Avatar */}
                  <div style={{
                    width: 36, height: 36, flexShrink: 0,
                    border: `1px solid ${msg.role === "examiner" ? "#c9a84c" : "#2a3a2a"}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14, color: msg.role === "examiner" ? "#c9a84c" : "#4a6a4a",
                    background: msg.role === "examiner" ? "rgba(201,168,76,0.08)" : "rgba(74,106,74,0.08)",
                  }}>
                    {msg.role === "examiner" ? "⚖" : "✎"}
                  </div>
                  <div style={{ maxWidth: "80%" }}>
                    <div style={{
                      fontSize: 10, letterSpacing: "0.2em", fontFamily: "monospace",
                      color: msg.role === "examiner" ? "#c9a84c" : "#4a6a4a",
                      textTransform: "uppercase", marginBottom: 6,
                    }}>
                      {msg.role === "examiner" ? "Examiner" : studentName}
                    </div>
                    <div style={{
                      background: msg.role === "examiner"
                        ? "rgba(201,168,76,0.05)"
                        : "rgba(74,106,74,0.08)",
                      border: `1px solid ${msg.role === "examiner" ? "rgba(201,168,76,0.2)" : "rgba(74,106,74,0.2)"}`,
                      padding: "14px 18px",
                      fontSize: 15, lineHeight: 1.7, color: "#d8d0c0",
                      whiteSpace: "pre-wrap",
                    }}>
                      {msg.text}
                    </div>
                  </div>
                </div>
              ))}

              {loading && (
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start", animation: "fadeIn 0.3s ease" }}>
                  <div style={{
                    width: 36, height: 36, border: "1px solid #c9a84c",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14, color: "#c9a84c",
                    background: "rgba(201,168,76,0.08)",
                  }}>⚖</div>
                  <div style={{ paddingTop: 8 }}>
                    <div style={{ fontSize: 10, letterSpacing: "0.2em", fontFamily: "monospace", color: "#c9a84c", textTransform: "uppercase", marginBottom: 10 }}>
                      Examiner
                    </div>
                    <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                      {[0, 1, 2].map(d => (
                        <div key={d} style={{
                          width: 6, height: 6, background: "#c9a84c",
                          animation: `blink 1.2s ${d * 0.2}s infinite`,
                        }} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Input area */}
            <div style={{
              border: "1px solid rgba(201,168,76,0.2)",
              background: "rgba(201,168,76,0.03)",
              padding: 16,
            }}>
              <div style={{
                fontSize: 10, letterSpacing: "0.2em", fontFamily: "monospace",
                color: "#4a3f30", textTransform: "uppercase", marginBottom: 8,
              }}>
                Your Answer — Press Enter to submit
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKey}
                  disabled={loading}
                  placeholder="Type your answer here..."
                  rows={3}
                  style={{
                    flex: 1, background: "transparent", border: "none",
                    borderBottom: "1px solid #2a2520",
                    color: "#e8e0d0", padding: "8px 0", fontSize: 15,
                    fontFamily: "Georgia, serif", outline: "none", resize: "none",
                    lineHeight: 1.6,
                    opacity: loading ? 0.5 : 1,
                  }}
                />
                <button
                  onClick={sendAnswer}
                  disabled={loading || !input.trim()}
                  style={{
                    background: input.trim() && !loading ? "#c9a84c" : "transparent",
                    border: `1px solid ${input.trim() && !loading ? "#c9a84c" : "#2a2520"}`,
                    color: input.trim() && !loading ? "#0a0c10" : "#3a3528",
                    width: 48, height: 48, cursor: input.trim() && !loading ? "pointer" : "not-allowed",
                    fontSize: 18, transition: "all 0.2s", alignSelf: "flex-end",
                    flexShrink: 0,
                  }}
                >
                  →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RESULT PHASE */}
        {phase === "result" && finalResult && (
          <div style={{ paddingTop: 60, textAlign: "center", animation: "fadeIn 0.8s ease" }}>
            <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }`}</style>

            <div style={{
              fontSize: 11, letterSpacing: "0.4em", color: "#c9a84c",
              textTransform: "uppercase", fontFamily: "monospace", marginBottom: 32,
            }}>
              ◆ Examination Complete ◆
            </div>

            <div style={{
              width: 120, height: 120, margin: "0 auto 32px",
              border: `3px solid ${gradeColor[finalResult.grade] || "#c9a84c"}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              position: "relative",
            }}>
              <div style={{
                position: "absolute", inset: 6,
                border: `1px solid ${gradeColor[finalResult.grade] || "#c9a84c"}`,
                opacity: 0.3,
              }} />
              <span style={{
                fontSize: 56, fontWeight: 400,
                color: gradeColor[finalResult.grade] || "#c9a84c",
                lineHeight: 1,
              }}>
                {finalResult.grade}
              </span>
            </div>

            <div style={{ fontSize: 22, color: "#f0e8d8", marginBottom: 8 }}>
              {studentName}
            </div>
            <div style={{ fontSize: 13, color: "#6b6355", fontFamily: "monospace", letterSpacing: "0.1em", marginBottom: 40 }}>
              {activeSubject}
            </div>

            <div style={{
              background: "rgba(201,168,76,0.04)",
              border: "1px solid rgba(201,168,76,0.15)",
              padding: "28px 32px", textAlign: "left", marginBottom: 32,
            }}>
              <div style={{
                fontSize: 10, letterSpacing: "0.25em", color: "#c9a84c",
                textTransform: "uppercase", fontFamily: "monospace", marginBottom: 14,
              }}>
                Examiner's Assessment
              </div>
              <div style={{ fontSize: 15, lineHeight: 1.8, color: "#c8bfb0", whiteSpace: "pre-wrap" }}>
                {finalResult.feedback.replace("FINAL ASSESSMENT:", "").trim()}
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button onClick={restart} style={{
                background: "#c9a84c", border: "none", color: "#0a0c10",
                padding: "14px 32px", fontSize: 12, letterSpacing: "0.25em",
                textTransform: "uppercase", fontFamily: "monospace",
                cursor: "pointer", fontWeight: "bold", transition: "background 0.2s",
              }}
                onMouseEnter={e => e.target.style.background = "#d4b45a"}
                onMouseLeave={e => e.target.style.background = "#c9a84c"}
              >
                New Examination
              </button>
              <button onClick={() => setPhase("viva")} style={{
                background: "transparent", border: "1px solid #2a2520",
                color: "#6b6355", padding: "14px 32px", fontSize: 12, letterSpacing: "0.25em",
                textTransform: "uppercase", fontFamily: "monospace",
                cursor: "pointer", transition: "all 0.2s",
              }}
                onMouseEnter={e => { e.target.style.borderColor = "#c9a84c"; e.target.style.color = "#c9a84c"; }}
                onMouseLeave={e => { e.target.style.borderColor = "#2a2520"; e.target.style.color = "#6b6355"; }}
              >
                Review Transcript
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
