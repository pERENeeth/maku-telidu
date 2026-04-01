import React, { useState, useRef } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import './App.css';

function App() {
  const [username, setUsername] = useState('');
  const [roomId, setRoomId] = useState('');
  const [inRoom, setInRoom] = useState(false);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  
  const stompClientRef = useRef(null);

  const connect = (targetRoomId) => {
    if (!username.trim() || !targetRoomId.trim()) return;

    const socket = new SockJS('http://localhost:8080/ws');
    const stompClient = new Client({
      webSocketFactory: () => socket,
      debug: (str) => {
        console.log(str);
      },
      reconnectDelay: 5000,
      onConnect: () => {
        setRoomId(targetRoomId);
        setInRoom(true);

        // Subscribe to the public topic for the room
        stompClient.subscribe(`/topic/${targetRoomId}`, (payload) => {
          const message = JSON.parse(payload.body);
          setMessages((prev) => [...prev, message]);
        });

        // Tell the server we joined
        stompClient.publish({
          destination: `/app/chat/${targetRoomId}/addUser`,
          body: JSON.stringify({ sender: username, type: 'JOIN' }),
        });
      },
      onStompError: (frame) => {
        console.error('Broker reported error: ' + frame.headers['message']);
        console.error('Additional details: ' + frame.body);
      },
    });

    stompClient.activate();
    stompClientRef.current = stompClient;
  };

  const handleJoinRoom = () => {
    connect(roomId);
  };

  const handleCreateRoom = () => {
    const newRoomId = Math.random().toString(36).substring(2, 9);
    setRoomId(newRoomId);
    connect(newRoomId);
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (messageInput && stompClientRef.current && stompClientRef.current.connected) {
      const chatMessage = {
        sender: username,
        content: messageInput,
        type: 'CHAT',
      };
      
      stompClientRef.current.publish({
        destination: `/app/chat/${roomId}/sendMessage`,
        body: JSON.stringify(chatMessage),
      });
      
      setMessageInput('');
    }
  };

  const leaveRoom = () => {
    if (stompClientRef.current) {
      stompClientRef.current.deactivate();
    }
    setInRoom(false);
    setMessages([]);
    setRoomId('');
  };

  return (
    <div className="app-container">
      {!inRoom ? (
        <div className="login-container">
          <h2>Welcome to Spring Chat Rooms</h2>
          <div className="form-group">
            <input
              type="text"
              placeholder="Enter Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="form-group">
            <input
              type="text"
              placeholder="Enter Room ID to Join"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            />
          </div>
          <div className="button-group">
            <button onClick={handleJoinRoom} className="btn btn-primary" disabled={!username || !roomId}>Join Room</button>
            <button onClick={handleCreateRoom} className="btn btn-secondary" disabled={!username}>Create New Room</button>
          </div>
        </div>
      ) : (
        <div className="chat-container">
          <div className="chat-header">
            <h3>Room: {roomId}</h3>
            <button onClick={leaveRoom} className="btn-leave">Leave</button>
          </div>
          <div className="chat-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.type === 'JOIN' || msg.type === 'LEAVE' ? 'event-message' : msg.sender === username ? 'my-message' : 'other-message'}`}>
                {msg.type === 'JOIN' && <span>{msg.sender} joined!</span>}
                {msg.type === 'LEAVE' && <span>{msg.sender} left!</span>}
                {msg.type === 'CHAT' && (
                  <>
                    <div className="sender">{msg.sender}</div>
                    <div className="content">{msg.content}</div>
                  </>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={sendMessage} className="chat-inputForm">
            <input
              type="text"
              placeholder="Type a message..."
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">Send</button>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
