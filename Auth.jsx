import React, { useState } from "react";
import { signIn, signUp } from "./auth";

export default function Auth({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (mode === "signup") {
        await signUp(email.trim(), password);
        setMessage("تم إنشاء الحساب. افحص بريدك الإلكتروني لتأكيد الحساب.");
      } else {
        const data = await signIn(email.trim(), password);

        if (data.user) {
          onLogin(data.user);
        }
      }
    } catch (error) {
      setMessage(error.message || "حدث خطأ، حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      maxWidth: 420,
      margin: "70px auto",
      padding: 25,
      background: "#fff",
      borderRadius: 14,
      boxShadow: "0 4px 20px #0001",
      direction: "rtl",
      fontFamily: "Arial"
    }}>
      <h2 style={{ color: "#173b32", textAlign: "center" }}>
        Almajd Price Manager
      </h2>

      <h3 style={{ textAlign: "center" }}>
        {mode === "login" ? "تسجيل الدخول" : "إنشاء حساب"}
      </h3>

      <form onSubmit={handleSubmit}>
        <label>البريد الإلكتروني</label>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          style={inputStyle}
        />

        <label>كلمة المرور</label>
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          minLength={6}
          style={inputStyle}
        />

        <button type="submit" disabled={loading} style={buttonStyle}>
          {loading
            ? "يرجى الانتظار..."
            : mode === "login"
              ? "دخول"
              : "إنشاء حساب"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setMessage("");
        }}
        style={{
          ...buttonStyle,
          background: "#e8eee9",
          color: "#173b32"
        }}
      >
        {mode === "login" ? "إنشاء حساب جديد" : "العودة لتسجيل الدخول"}
      </button>

      {message && (
        <p style={{ textAlign: "center", marginTop: 18 }}>
          {message}
        </p>
      )}
    </div>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  padding: 12,
  margin: "8px 0 18px",
  border: "1px solid #ccc",
  borderRadius: 8,
  fontSize: 16,
  boxSizing: "border-box"
};

const buttonStyle = {
  display: "block",
  width: "100%",
  padding: 13,
  marginTop: 12,
  border: "none",
  borderRadius: 8,
  background: "#173b32",
  color: "white",
  fontSize: 16,
  cursor: "pointer"
};
