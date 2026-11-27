import React, { useEffect, useState } from "react";

export default function App() {
  const [customerId, setCustomerId] = useState("");
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("Select a customer in the Update section and save changes to track successful updates.");
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    const handleUpdate = async (event) => {
      const id = event.detail?.customerId;
      if (!id) return;
      try {
        const response = await fetch(`/api/count/${encodeURIComponent(id)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load update count");
        setCustomerId(id);
        setCount(data.count);
        setMessage(`Thank you! ${id} was updated successfully.`);
        setNotice(true);
      } catch (error) {
        setMessage(error.message);
      }
    };
    window.addEventListener("customer-updated", handleUpdate);
    return () => window.removeEventListener("customer-updated", handleUpdate);
  }, []);

  return (
    <section className={`react-count-card ${notice ? "is-success" : ""}`}>
      <div className="react-count-copy">
        <span className="react-count-eyebrow">EXPERIMENT 4 · REACT FEATURE</span>
        <h2>Customer Update Counter</h2>
        <p>{message}</p>
      </div>
      <div className="react-count-value">
        <span>{customerId || "UPDATE COUNT"}</span>
        <strong>{count}</strong>
        <small>Successful updates</small>
      </div>
    </section>
  );
}
