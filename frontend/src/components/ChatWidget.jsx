import React, { useState, useEffect, useRef } from "react";
import { MessageCircle, X, Send, Bot, Loader2, Mic, Paperclip as PaperclipIcon, StopCircle, AlertCircle, Smile } from "lucide-react";
import axios from "axios";
import { API_BASE_URL } from "../api_config";

const EmojiPicker = ({ onSelect, onClose }) => {
  const emojis = ["😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😌","😍","🥰","😘","😗","😙","😚","😋","😛","😝","😜","🤪","🤨","🧐","🤓","😎","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","☹️","😣","😖","😫","😩","🥺","😢","😭","😤","😠","😡","👍","👎","👏","🙌","👋","🤝","🙏","✌️","🤟","🤘","👌","👊","✊","🤛","🤜","🤞","👈","👉","👆","👇","☝️","✋","🤚","🖐️","🖖","👋","🤙","💪","👂","🦻","👃","👣","👁️","👀","🧠"];
  return (
    <div style={{ position: "absolute", bottom: "60px", right: "0", background: "#1a1a1a", border: "1px solid #333", borderRadius: "12px", padding: "8px", display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: "4px", maxHeight: "200px", overflowY: "auto", boxShadow: "0 4px 12px rgba(0,0,0,0.4)", zIndex: 10000 }}>
      {emojis.map(emoji => (<button key={emoji} onClick={() => onSelect(emoji)} style={{ background: "transparent", border: "none", fontSize: "18px", cursor: "pointer", padding: "4px", borderRadius: "4px" }}>{emoji}</button>))}
    </div>
  );
};

const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationStep, setConversationStep] = useState("greeting");
  const [userData, setUserData] = useState({ name: "", rut: "", phone: "", email: "", company: "", ticket: "" });
  const [sessionUuid, setSessionUuid] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [error, setError] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [conversationEnded, setConversationEnded] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const inputRef = useRef(null);
  const lastMessageIdRef = useRef(0);

  useEffect(() => { const timer = setTimeout(() => setIsOpen(true), 1500); return () => clearTimeout(timer); }, []);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      addBotMessage("¡Hola! 👋 Bienvenido a X-SCALE Support. Soy tu asistente virtual.");
      setTimeout(() => { addBotMessage("Para comenzar, ¿me podrias decir tu nombre completo?"); setConversationStep("asking_name"); }, 1000);
    }
  }, [isOpen]);

  useEffect(() => { scrollToBottom(); }, [messages, isOpen]);

  useEffect(() => {
    let interval;
    if (sessionUuid && conversationStep === "chat_with_support" && !conversationEnded) {
      interval = setInterval(async () => {
        try {
          const res = await axios.get(API_BASE_URL + "/chat/history/" + sessionUuid, { timeout: 5000 });
          if (res.data && res.data.length > 0) {
            const lastMsg = res.data[res.data.length - 1];
            if (lastMsg.id > lastMessageIdRef.current) {
              if (lastMsg.content && lastMsg.content.includes("finalizada")) {
                setConversationEnded(true);
                addBotMessage("🔒 Se ha finalizado la conversacion. Gracias por contactar a X-SCALE Support.");
                lastMessageIdRef.current = lastMsg.id;
                return;
              }
              if (lastMsg.sender_type === "operator") {
                setMessages(prev => { const exists = prev.some(m => m.id === lastMsg.id); if (exists) return prev; return [...prev, { id: lastMsg.id, text: lastMsg.content, sender: "operator", type: lastMsg.message_type || "text", time: new Date(lastMsg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]; });
                lastMessageIdRef.current = lastMsg.id;
              }
            }
          }
        } catch (e) { console.log("Poll error:", e.message); }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [sessionUuid, conversationStep, conversationEnded]);

  const scrollToBottom = () => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); };
  const addBotMessage = (text) => { setMessages(prev => [...prev, { id: Date.now(), text, sender: "bot", type: "text", time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]); };
  const addUserMessage = (text, messageType = "text", mediaPath = null) => { setMessages(prev => [...prev, { id: Date.now(), text, sender: "user", type: messageType, mediaPath, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]); };

  const handleInput = async (forcedText = null) => {
    const currentInput = forcedText || input;
    if (!currentInput.trim() || isLoading || conversationEnded) return;
    setInput(""); setError(null); addUserMessage(currentInput); await processStep(currentInput);
  };

  const processStep = async (text) => {
    setIsLoading(true); await new Promise(r => setTimeout(r, 600)); const lower = text.toLowerCase();
    switch (conversationStep) {
      case "asking_name": setUserData(prev => ({ ...prev, name: text })); addBotMessage("Gracias " + text + ". ¿Cual es tu RUT? (ej: 12.345.678-9)"); setConversationStep("asking_rut"); break;
      case "asking_rut": setUserData(prev => ({ ...prev, rut: text })); addBotMessage("Perfecto. ¿Cual es tu numero de telefono?"); setConversationStep("asking_phone"); break;
      case "asking_phone": setUserData(prev => ({ ...prev, phone: text })); addBotMessage("Excelente. ¿Cual es tu correo electronico?"); setConversationStep("asking_email"); break;
      case "asking_email": setUserData(prev => ({ ...prev, email: text })); addBotMessage("Gracias. ¿A que empresa perteneces?"); setConversationStep("asking_company"); break;
      case "asking_company": setUserData(prev => ({ ...prev, company: text })); addBotMessage("Perfecto. ¿Por que numero de Ticket consultas? (Si no tienes, escribe ninguno)"); setConversationStep("asking_ticket"); break;
      case "asking_ticket": setUserData(prev => ({ ...prev, ticket: text })); addBotMessage("¡Gracias por los datos! 📋"); setTimeout(() => { addBotMessage("¿Deseas ponerte en contacto con el area de soporte en vivo?"); addBotMessage("Escribe SI para hablar con un ejecutivo o NO para continuar con asistencia virtual."); setConversationStep("waiting_support_confirmation"); }, 800); break;
      case "waiting_support_confirmation": if (lower.includes("si") || lower.includes("si") || lower.includes("quiero") || lower.includes("deseo")) { await escalateToHumanSupport(); } else { addBotMessage("Entendido. ¿En que mas puedo ayudarte hoy?"); setConversationStep("general_assistance"); } break;
      case "general_assistance": if (lower.includes("ticket") || lower.includes("estado")) { await checkTicketStatus(text); } else if (lower.includes("gracias") || lower.includes("chao") || lower.includes("adios")) { addBotMessage("¡Gracias por contactar a X-SCALE! Que tengas un excelente dia. 👋"); } else { addBotMessage("Gracias por tu mensaje. ¿Deseas hablar con un ejecutivo de soporte? (SI/NO)"); setConversationStep("waiting_support_confirmation"); } break;
      default: addBotMessage("¿En que mas puedo ayudarte?");
    }
    setIsLoading(false);
  };

  const escalateToHumanSupport = async () => {
    setIsLoading(true); setError(null); addBotMessage("⏳ Contactando con un ejecutivo de soporte...");
    try {
      const startData = { rut: userData.rut, name: userData.name, company: userData.company, email: userData.email, ticket: userData.ticket || "N/A" };
      const startRes = await axios.post(API_BASE_URL + "/chat/start", startData, { headers: { "Content-Type": "application/json" }, timeout: 10000 });
      const newSessionUuid = startRes.data.session_uuid; setSessionUuid(newSessionUuid); lastMessageIdRef.current = 0;
      const escalationMessage = new FormData();
      escalationMessage.append("session_uuid", newSessionUuid);
      escalationMessage.append("content", "Solicito soporte en vivo");
      escalationMessage.append("sender_type", "client");
      escalationMessage.append("sender_name", userData.name);
      escalationMessage.append("support_mode", "chat");
      await axios.post(API_BASE_URL + "/chat/message", escalationMessage, { timeout: 10000 });
      const escalateData = { nombre: userData.name, rut: userData.rut, telefono: userData.phone, correo: userData.email, mensaje: "Cliente solicita soporte en vivo. Ticket: " + (userData.ticket || "N/A") };
      await axios.post(API_BASE_URL + "/chat/escalate", escalateData, { headers: { "Content-Type": "application/json" }, timeout: 10000 });
      addBotMessage("✅ ¡Perfecto! Un ejecutivo de soporte se conectara contigo en breve."); addBotMessage("💬 Ahora estas conectado con un ejecutivo. Escribe tu consulta y te responderemos lo antes posible."); setConversationStep("chat_with_support");
    } catch (error) { console.error("Escalation error:", error); addBotMessage("⚠️ Hubo un error al contactar soporte. Intenta nuevamente."); setConversationStep("general_assistance"); }
    setIsLoading(false);
  };

  const checkTicketStatus = async (text) => { setIsLoading(true); try { const res = await axios.post(API_BASE_URL + "/chat/validate", { rut: userData.rut, ticket: userData.ticket }, { timeout: 10000 }); if (res.data.ticket_found) { addBotMessage("El estado de tu ticket es: " + res.data.ticket_status); } else { addBotMessage("No encontre informacion sobre ese ticket."); } } catch (error) { addBotMessage("No pude consultar el estado. Por favor intenta nuevamente."); } setIsLoading(false); };

  const handleFileSelect = async (e) => { const file = e.target.files[0]; if (!file || !sessionUuid || conversationEnded) return; const formData = new FormData(); formData.append("session_uuid", sessionUuid); formData.append("sender_type", "client"); formData.append("sender_name", userData.name); formData.append("file", file); formData.append("content", ""); try { await axios.post(API_BASE_URL + "/chat/message", formData, { timeout: 10000 }); addUserMessage(file.name, "file", URL.createObjectURL(file)); } catch (error) { console.error("Error uploading file:", error); addBotMessage("⚠️ Error al subir archivo."); } };

  const startRecording = async () => { try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const recorder = new MediaRecorder(stream); const chunks = []; recorder.ondataavailable = e => chunks.push(e.data); recorder.onstop = async () => { const blob = new Blob(chunks, { type: "audio/ogg; codecs=opus" }); const formData = new FormData(); formData.append("session_uuid", sessionUuid); formData.append("sender_type", "client"); formData.append("sender_name", userData.name); formData.append("file", blob, "voice_message.ogg"); formData.append("content", ""); try { await axios.post(API_BASE_URL + "/chat/message", formData, { timeout: 10000 }); addUserMessage("Mensaje de voz", "audio", URL.createObjectURL(blob)); } catch (error) { console.error("Error sending audio:", error); } stream.getTracks().forEach(track => track.stop()); }; recorder.start(); setMediaRecorder(recorder); setIsRecording(true); } catch (error) { console.error("Error accessing microphone:", error); alert("No se pudo acceder al microfono."); } };
  const stopRecording = () => { if (mediaRecorder) { mediaRecorder.stop(); setIsRecording(false); setMediaRecorder(null); } };
  const addEmoji = (emoji) => { setInput(prev => prev + emoji); setShowEmojiPicker(false); if (inputRef.current) inputRef.current.focus(); };

  const sendMessage = async () => {
    if (!input.trim() || conversationEnded) return;
    if (conversationStep === "chat_with_support" && sessionUuid) {
      try { const formData = new FormData(); formData.append("session_uuid", sessionUuid); formData.append("sender_type", "client"); formData.append("sender_name", userData.name); formData.append("content", input); await axios.post(API_BASE_URL + "/chat/message", formData, { timeout: 10000 }); addUserMessage(input); setInput(""); const res = await axios.get(API_BASE_URL + "/chat/history/" + sessionUuid, { timeout: 5000 }); if (res.data && res.data.length > 0) { lastMessageIdRef.current = res.data[res.data.length - 1].id; } } catch (error) { console.error("Error sending message:", error); addBotMessage("⚠️ Error al enviar mensaje."); }
    } else { handleInput(); }
  };

  if (conversationEnded) { return (<div style={{ position: "fixed", bottom: "20px", right: "20px", zIndex: 9999 }}><div style={{ width: "400px", background: "#1a1a1a", borderRadius: "16px", boxShadow: "0 8px 32px rgba(0,0,0,0.4)", display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid #333" }}><div style={{ padding: "16px", background: "linear-gradient(135deg, #45aed6, #1f4f7d)", display: "flex", alignItems: "center", justifyContent: "center", color: "white" }}><h3 style={{ margin: 0, fontSize: "16px", fontWeight: "bold" }}>X-SCALE Support</h3></div><div style={{ padding: "40px 20px", background: "#121212", textAlign: "center" }}><div style={{ fontSize: "48px", marginBottom: "16px" }}>🔒</div><p style={{ color: "#ffffff", fontSize: "16px", fontWeight: "600", marginBottom: "8px" }}>Se ha finalizado la conversacion</p><p style={{ color: "#b0b0b0", fontSize: "14px" }}>Gracias por contactar a X-SCALE Support</p><button onClick={() => { setConversationEnded(false); setMessages([]); setSessionUuid(null); setConversationStep("greeting"); setIsOpen(false); }} style={{ marginTop: "24px", padding: "12px 24px", background: "linear-gradient(135deg, #45aed6, #1f4f7d)", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "14px", fontWeight: "600" }}>Iniciar nueva conversacion</button></div></div></div>); }

  return (<div style={{ position: "fixed", bottom: "20px", right: "20px", zIndex: 9999 }}><style>{`@media (max-width: 768px) { .chat-widget-container { width: calc(100vw - 40px) !important; height: calc(100vh - 120px) !important; bottom: 80px !important; right: 20px !important; } }`}</style>{!isOpen ? (<button onClick={() => setIsOpen(true)} className="chat-toggle-btn" style={{ width: "60px", height: "60px", borderRadius: "50%", background: "linear-gradient(135deg, #45aed6, #1f4f7d)", border: "none", color: "white", cursor: "pointer", boxShadow: "0 4px 12px rgba(69, 174, 214, 0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}><MessageCircle size={28} /></button>) : (<div className="chat-widget-container" style={{ width: "420px", maxWidth: "calc(100vw - 40px)", height: "650px", maxHeight: "calc(100vh - 120px)", background: "#1a1a1a", borderRadius: "16px", boxShadow: "0 8px 32px rgba(0,0,0,0.4)", display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid #333" }}><div style={{ padding: "16px", background: "linear-gradient(135deg, #45aed6, #1f4f7d)", display: "flex", alignItems: "center", justifyContent: "space-between", color: "white" }}><div style={{ display: "flex", alignItems: "center", gap: "12px" }}><div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center", color: "#45aed6" }}><Bot size={24} /></div><div><h3 style={{ margin: 0, fontSize: "16px", fontWeight: "bold" }}>X-SCALE Support</h3><p style={{ margin: 0, fontSize: "12px", opacity: 0.9 }}>Asistente Virtual</p></div></div><button onClick={() => setIsOpen(false)} style={{ background: "transparent", border: "none", color: "white", cursor: "pointer", padding: "8px" }}><X size={24} /></button></div><div style={{ flex: 1, overflowY: "auto", padding: "16px", background: "#121212" }}>{error && (<div style={{ padding: "10px", background: "rgba(239, 68, 68, 0.2)", border: "1px solid #ef4444", borderRadius: "8px", color: "#ef4444", marginBottom: "12px", fontSize: "13px" }}><AlertCircle size={16} style={{ display: "inline", marginRight: "8px" }} />{error}</div>)}{messages.map((msg) => (<div key={msg.id} style={{ display: "flex", justifyContent: msg.sender === "user" || msg.sender === "client" ? "flex-end" : "flex-start", marginBottom: "12px" }}><div style={{ maxWidth: "75%", padding: "10px 14px", borderRadius: "16px", background: msg.sender === "user" || msg.sender === "client" ? "linear-gradient(135deg, #2563eb, #1d4ed8)" : "linear-gradient(135deg, #45aed6, #1f4f7d)", color: "white", fontSize: "14px", lineHeight: 1.4 }}>{msg.type === "file" && <p style={{ margin: "0 0 8px 0", fontSize: "12px" }}>📎 Archivo adjunto</p>}{msg.type === "audio" && <p style={{ margin: "0 0 8px 0", fontSize: "12px" }}>🎤 Mensaje de voz</p>}<p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{msg.text}</p><p style={{ margin: "4px 0 0 0", fontSize: "10px", opacity: 0.7, textAlign: "right" }}>{msg.time}</p></div></div>))}{isLoading && (<div style={{ display: "flex", justifyContent: "flex-start", marginBottom: "12px" }}><div style={{ padding: "10px 14px", borderRadius: "16px", background: "linear-gradient(135deg, #45aed6, #1f4f7d)", color: "white" }}><Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /></div></div>)}<div ref={messagesEndRef} /></div><div style={{ padding: "12px", background: "#1a1a1a", borderTop: "1px solid #333", position: "relative" }}>{showEmojiPicker && <EmojiPicker onSelect={addEmoji} onClose={() => setShowEmojiPicker(false)} />}{sessionUuid && conversationStep === "chat_with_support" ? (<div style={{ display: "flex", gap: "8px", alignItems: "center" }}><input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: "none" }} /><button onClick={() => fileInputRef.current.click()} style={{ background: "transparent", border: "none", color: "#45aed6", cursor: "pointer", padding: "8px" }} title="Adjuntar archivo"><PaperclipIcon size={20} /></button><button onClick={isRecording ? stopRecording : startRecording} style={{ background: isRecording ? "rgba(239, 68, 68, 0.2)" : "transparent", border: "none", color: isRecording ? "#ef4444" : "#45aed6", cursor: "pointer", padding: "8px" }} title={isRecording ? "Detener grabacion" : "Grabar audio"}>{isRecording ? <StopCircle size={20} /> : <Mic size={20} />}</button><button onClick={() => setShowEmojiPicker(!showEmojiPicker)} style={{ background: "transparent", border: "none", color: "#45aed6", cursor: "pointer", padding: "8px" }} title="Emoticones"><Smile size={20} /></button><input ref={inputRef} type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendMessage()} placeholder="Escribe tu mensaje..." style={{ flex: 1, padding: "10px 14px", borderRadius: "20px", border: "1px solid #333", background: "#121212", color: "white", outline: "none" }} /><button onClick={sendMessage} style={{ background: "linear-gradient(135deg, #45aed6, #1f4f7d)", border: "none", borderRadius: "50%", width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", color: "white", cursor: "pointer" }}><Send size={18} /></button></div>) : (<div style={{ display: "flex", gap: "8px" }}><input ref={inputRef} type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleInput()} placeholder="Escribe tu respuesta..." disabled={isLoading} style={{ flex: 1, padding: "10px 14px", borderRadius: "20px", border: "1px solid #333", background: "#121212", color: "white", outline: "none" }} /><button onClick={() => handleInput()} disabled={isLoading || !input.trim()} style={{ background: isLoading || !input.trim() ? "#333" : "linear-gradient(135deg, #45aed6, #1f4f7d)", border: "none", borderRadius: "50%", width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", color: "white", cursor: isLoading || !input.trim() ? "not-allowed" : "pointer" }}><Send size={18} /></button></div>)}</div></div>)}</div>);
};

export default ChatWidget;
