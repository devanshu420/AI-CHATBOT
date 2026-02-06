import { useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'

import './App.css'

function App() {
  const apiBaseUrl = useMemo(
    () => import.meta.env.VITE_API_URL || 'http://localhost:3000',
    []
  )

  const [messages, setMessages] = useState([])
  const [inputText, setInputText] = useState('')
  const [socket, setSocket] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [authError, setAuthError] = useState('')
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: ''
  })
  const [token, setToken] = useState(() => localStorage.getItem('authToken') || '')
  const [currentUser, setCurrentUser] = useState(() => {
    const storedUser = localStorage.getItem('authUser')
    return storedUser ? JSON.parse(storedUser) : null
  })

  const handleSendMessage = () => {
    if (inputText.trim() === '' || !socket) return

    const userMessage = {
      id: Date.now(),
      text: inputText,
      timestamp: new Date().toLocaleTimeString(),
      sender: 'user'
    }

    setMessages(prevMessages => [...prevMessages, userMessage])

    socket.emit('ai-message', inputText)

    setInputText('')
  }

  const handleInputChange = (e) => {
    setInputText(e.target.value)
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage()
    }
  }

  const handleAuthInputChange = (e) => {
    const { name, value } = e.target
    setAuthForm(prev => ({ ...prev, [name]: value }))
  }

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setAuthError('')

    const endpoint = authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login'
    const payload =
      authMode === 'signup'
        ? {
            name: authForm.name.trim(),
            email: authForm.email.trim(),
            password: authForm.password
          }
        : {
            email: authForm.email.trim(),
            password: authForm.password
          }

    try {
      const response = await fetch(`${apiBaseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      const data = await response.json()

      if (!response.ok) {
        setAuthError(data.message || 'Authentication failed.')
        return
      }

      setToken(data.token)
      setCurrentUser(data.user)
      localStorage.setItem('authToken', data.token)
      localStorage.setItem('authUser', JSON.stringify(data.user))
      setAuthForm({ name: '', email: '', password: '' })
    } catch (error) {
      setAuthError('Unable to connect to the server.')
    }
  }

  const handleLogout = () => {
    setToken('')
    setCurrentUser(null)
    setMessages([])
    localStorage.removeItem('authToken')
    localStorage.removeItem('authUser')
    if (socket) {
      socket.disconnect()
    }
    setSocket(null)
  }

  useEffect(() => {
    if (!token) {
      return undefined
    }

    const socketInstance = io(apiBaseUrl, {
      auth: {
        token
      }
    })
    setSocket(socketInstance)

    socketInstance.on('ai-message-response', (response) => {
      const botMessage = {
        id: Date.now() + 1,
        text: response,
        timestamp: new Date().toLocaleTimeString(),
        sender: 'bot'
      }

      setMessages(prevMessages => [...prevMessages, botMessage])
    })

    return () => {
      socketInstance.disconnect()
    }
  }, [apiBaseUrl, token])

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <h1>{authMode === 'signup' ? 'Create account' : 'Welcome back'}</h1>
            <p>
              {authMode === 'signup'
                ? 'Sign up to start chatting with your AI assistant.'
                : 'Log in to continue your conversation.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleAuthSubmit}>
            {authMode === 'signup' && (
              <label className="auth-field">
                Name
                <input
                  type="text"
                  name="name"
                  value={authForm.name}
                  onChange={handleAuthInputChange}
                  placeholder="Jane Doe"
                  required
                />
              </label>
            )}
            <label className="auth-field">
              Email
              <input
                type="email"
                name="email"
                value={authForm.email}
                onChange={handleAuthInputChange}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="auth-field">
              Password
              <input
                type="password"
                name="password"
                value={authForm.password}
                onChange={handleAuthInputChange}
                placeholder="Minimum 6 characters"
                required
              />
            </label>

            {authError && <p className="auth-error">{authError}</p>}

            <button className="auth-submit" type="submit">
              {authMode === 'signup' ? 'Sign up' : 'Log in'}
            </button>
          </form>

          <button
            className="auth-toggle"
            type="button"
            onClick={() => {
              setAuthMode(prev => (prev === 'signup' ? 'login' : 'signup'))
              setAuthError('')
            }}
          >
            {authMode === 'signup'
              ? 'Already have an account? Log in'
              : "Don't have an account? Sign up"}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="chat-container">
      <div className="chat-header">
        <div>
          <h1>Chat Interface</h1>
          {currentUser && <p className="chat-subtitle">Signed in as {currentUser.name}</p>}
        </div>
        <button className="logout-button" type="button" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="no-messages">
            <p>Start a conversation...</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`message ${message.sender === 'user' ? 'user-message' : 'bot-message'}`}
            >
              <div className="message-content">
                <span className="message-text">{message.text}</span>
                <span className="message-timestamp">{message.timestamp}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="chat-input">
        <input
          type="text"
          value={inputText}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          placeholder="Type your message..."
          className="input-field"
          disabled={!socket}
        />
        <button
          onClick={handleSendMessage}
          className="send-button"
          disabled={inputText.trim() === '' || !socket}
        >
          Send
        </button>
      </div>
    </div>
  )
}

export default App
