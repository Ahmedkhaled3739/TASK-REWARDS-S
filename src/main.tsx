
import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

function App() {
  return (
    <main className="app">
      <div className="card">
        <h1>TASK REWARDS</h1>
        <p>مرحبًا بك في تطبيق المهام والمكافآت</p>
        <p>تم تشغيل واجهة التطبيق بنجاح.</p>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
  
