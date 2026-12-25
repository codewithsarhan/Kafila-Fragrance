import { useEffect, useState } from "react";
import { brand } from "../../config/brand";
import Loader from "../../components/common/Loader";
import { deleteMessage, setMessageRead, subscribeMessages } from "../../services/messageService";
import { adminUid } from "../../config/env";

export default function CustomerMessages() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const customerMessages = messages.filter((message) => message.senderUid && message.senderUid !== adminUid);

  useEffect(() => subscribeMessages((data) => { setMessages(data); setLoading(false); }, (subscriptionError) => { setError(subscriptionError.message); setLoading(false); }), []);

  async function markRead(message) {
    try { await setMessageRead(message.id, !message.read); } catch (actionError) { setError(actionError.message); }
  }

  async function remove(message) {
    if (!window.confirm(`Delete the message from ${message.name}?`)) return;
    try { await deleteMessage(message.id); } catch (actionError) { setError(actionError.message); }
  }

  return (
    <div className="admin-page"><div className="admin-page-heading"><div><p className="eyebrow">A NOTE FROM YOUR COMMUNITY</p><h1>Messages <span>{customerMessages.filter((message) => !message.read).length}</span></h1><p>Every conversation is part of the experience.</p></div></div>
      {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
      {loading ? <Loader label="Opening your inbox" /> : customerMessages.length ? <div className="message-list">{customerMessages.map((message) => {
        const phoneDigits = String(message.phone).replace(/\D/g, "");
        const whatsappNumber = phoneDigits.startsWith("0") ? `92${phoneDigits.slice(1)}` : phoneDigits;
        return <article className={`message-card ${message.read ? "is-read" : "is-unread"}`} key={message.id}><div className="message-card-top"><div><span className={`message-unread-dot ${message.read ? "hidden" : ""}`} /><span><strong>{message.name}</strong><small>{message.subject}</small></span></div><span className="message-date">{message.createdAt?.toDate ? message.createdAt.toDate().toLocaleString() : "Just now"}</span></div><p className="message-body">{message.message}</p><div className="message-meta"><a href={`tel:${message.phone}`}>{message.phone}</a>{message.email && <a href={`mailto:${message.email}`}>{message.email}</a>}</div><div className="message-actions"><a className="button button-whatsapp" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">Reply on WhatsApp ↗</a><button onClick={() => markRead(message)}>{message.read ? "Mark unread" : "Mark as read"}</button><button className="danger-text" onClick={() => remove(message)}>Delete</button></div></article>;
      })}</div> : <div className="admin-empty"><span>✉</span><h2>Your inbox is quiet.</h2><p>Customer messages will appear here.</p><a className="button button-outline" href={`mailto:${brand.email}`}>Open email</a></div>}
    </div>
  );
}