import React, { useState, useEffect, useRef } from 'react';
import '../styles/App.css';
import MarkdownRenderer from '../utils/MarkdownRenderer';
import { FiPaperclip } from "react-icons/fi";
import { IoCopyOutline } from "react-icons/io5";
import { CopyToClipboard } from 'react-copy-to-clipboard';
import { IoVolumeHighOutline } from "react-icons/io5";
import { FiLogOut } from "react-icons/fi";
import { IoMdSend } from "react-icons/io";
import { IoSendOutline } from "react-icons/io5";
import { FaMicrophone } from "react-icons/fa";
import { FaStopCircle } from "react-icons/fa";
import { MdHistoryToggleOff } from "react-icons/md";
import { FaHistory } from "react-icons/fa";
import { useNavigate } from 'react-router-dom';
function Appli() {
  const [question, setQuestion] = useState('');
  const [conversation, setConversation] = useState([]);
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);
  const [file, setFile] = useState(null);
  const backendUrl = process.env.REACT_APP_BACKEND_URL;
  const [wasVoiceInput, setWasVoiceInput] = useState(false);
  const navigate = useNavigate();
  const FILE_SIZE_LIMIT = 20 * 1024 * 1024; // 5MB size limit
  const fileInputRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.size > FILE_SIZE_LIMIT) {
      alert('File size exceeds 5MB limit.');
      setFile(null);
    } else {
      setFile(selectedFile);
    }
  };

  const handlePaperclipClick = () => {
    fileInputRef.current.click();
  };
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setQuestion(transcript);
        setWasVoiceInput(true);
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
      };

      recognition.onend = () => {
        setIsListening(false);
      };
    } else {
      alert('Speech recognition not supported in this browser.');
    }
  }, []);

  const fetchHistory = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('You need to be logged in to view history.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${backendUrl}/user/history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch history');

      const history = await response.json();
      const formattedHistory = history.flatMap(item => [
        { role: "user", content: item.question },
        { role: "AI", content: item.content }
      ]);


      setConversation(prev => [...formattedHistory, ...prev]);
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoading(false);
    }
  };


  const uploadFileWithQuestion = async () => {
    if (!file || !question.trim()) {
      alert('Please select a file and enter a question.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('question', question); 
    const token = localStorage.getItem('token');
    setLoading(true);

    try {
      const response = await fetch(`${backendUrl}/file/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);

      const result = await response.json();
      setConversation((prevConversation) => [
        ...prevConversation,
        { role: 'user', content: `Q: ${question} (with file: ${file.name})` },
        { role: 'AI', content: result.generatedText },
      ]);

      setFile(null);
      setQuestion('');
    } catch (error) {
      console.error('Error uploading file/question:', error);
      alert('Upload failed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };
  const speak = (text) => {
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    synth.speak(utterance);
  };

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
    setIsListening(!isListening);
  };
    const handleLogout = () => {
    localStorage.removeItem('token');
    setConversation([]);
    setQuestion('');
    navigate('/login');
  };
  const askQuestion = async () => {
    setLoading(true);
    const token = localStorage.getItem('token');
    if (!token) {
      alert('You must be logged in to ask a question.');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/chat/stream?prompt=${encodeURIComponent(question)}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

      const data = await response.json();
      const aiResponse = data.response.candidates[0].content.parts[0].text;

      setConversation((prevConversation) => [
        ...prevConversation,
        { role: 'user', content: question },
        { role: 'AI', content: aiResponse }
      ]);
      if (wasVoiceInput) {
        speak(aiResponse);
        setWasVoiceInput(false);
      }
      setQuestion('');
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      console.error('askQuestion error:', error.message);
      alert('An error occurred while asking the question: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="header">
      <h1 className="heading">Gemini Chat-Bhot</h1>
      <FiLogOut className="file-icon" onClick={handleLogout} style={{ cursor: "pointer" }}  title="Logout"/>
      </div>
      <div className="chat-container">
        {conversation.map((msg, index) => (
          <div key={index} className={`message ${msg.role}`}>
            {/* <strong>{msg.role === 'user' ? 'You' : 'GPT-4'}:</strong> */}
            <div className="message-content">
              <MarkdownRenderer content={msg.content} />
              {msg.role === 'AI' && (
                <div className="icon-container">
                  <CopyToClipboard text={msg.content}>
                    <IoCopyOutline className="copy-icon" title="Copy entire response" />
                  </CopyToClipboard>
                  <IoVolumeHighOutline
                    className="speak-icon"
                    title="Speak this response"
                    onClick={() => speak(msg.content)}
                    style={{ marginLeft: '10px', cursor: 'pointer' }}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>
      <textarea
        className="textarea"
        rows="4"
        placeholder="Ask a question..."
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      
        <FiPaperclip className="paperclip-icon" onClick={handlePaperclipClick}  title="Attach a file" style={{cursor: 'pointer'}}/>
        <input
          type="file"
          
          ref={fileInputRef}
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        {file && <p>Selected file: {file.name}</p>}

        <button className="button" onClick={uploadFileWithQuestion} disabled={loading || !file || !question}>
          {loading ? 'Uploading...' : 'Upload + Ask'}
        </button>

        <button className="button" onClick={fetchHistory} disabled={loading}>
          {loading ? <MdHistoryToggleOff /> : <FaHistory  title="Chat History"/>}
        </button>
        <button className="button" onClick={askQuestion} disabled={loading}>
          {loading ? <IoSendOutline /> : <IoMdSend />}
        </button>
        <button className="button" onClick={toggleListening}>
          {isListening ? <FaStopCircle /> : <FaMicrophone title="dictate" />}
        </button>

    </div>
  );

}

export default Appli;
