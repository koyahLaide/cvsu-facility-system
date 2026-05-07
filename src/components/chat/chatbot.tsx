'use client'

import { useState, useRef, useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { MessageCircle, Loader2, Bot, User, Minimize2, Maximize2, X } from 'lucide-react'

interface Message {
  id: string
  content: string
  isBot: boolean
  timestamp: Date
}

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      content: "Hello! I'm the CvSU Facility Services assistant. How can I help you today? You can ask me about:\n\n• How to submit a report\n• Report status updates\n• Categories and priorities\n• How the system works",
      isBot: true,
      timestamp: new Date()
    }
  ])
  const scrollRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      })
      
      const data = await response.json()
      
      if (!response.ok) {
        throw new Error(data.message || 'Failed to get response')
      }
      
      return data
    },
    onSuccess: (data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          content: data.message,
          isBot: true,
          timestamp: new Date()
        }
      ])
    },
    onError: () => {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          content: "I apologize, I encountered an error. Please try again later.",
          isBot: true,
          timestamp: new Date()
        }
      ])
    }
  })

  const handleQuickAction = (action: string) => {
    // Add user message
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        content: action,
        isBot: false,
        timestamp: new Date()
      }
    ])
    
    // Send to API
    sendMessageMutation.mutate(action)
  }

  // Quick action buttons - these will send the message directly
  const quickActions = [
    "How do I submit a report?",
    "Can I report anonymously?",
    "How do I track my report?",
    "What categories are available?"
  ]

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50"
        size="icon"
      >
        <MessageCircle className="h-6 w-6" />
      </Button>
    )
  }

  return (
    <Card className={`fixed bottom-6 right-6 z-50 shadow-xl transition-all duration-300 flex ${
      isMinimized ? 'w-80 h-auto' : 'w-96 h-[520px] flex-col'
    }`}>
            {/* Header */}
      <CardHeader 
        className="flex flex-row items-center gap-2 space-y-0 border-b shrink-0 cursor-pointer p-2"
        onClick={() => isMinimized && setIsMinimized(false)}
      >
        <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center shrink-0">
          <Bot className="w-3.5 h-3.5 text-primary-foreground" />
        </div>
        <CardTitle className="text-xs font-medium flex-1 min-w-0">
          CvSU Assistant
        </CardTitle>
        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation()
              setIsMinimized(!isMinimized)
            }}
          >
            {isMinimized ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation()
              setIsOpen(false)
            }}
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      </CardHeader>

      {!isMinimized && (
        <>
          {/* Messages */}
          <ScrollArea className="flex-1 min-h-0" ref={scrollRef}>
            <CardContent className="p-4 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-2 ${message.isBot ? 'justify-start' : 'justify-end'}`}
                >
                  {message.isBot && (
                    <div className="w-7 h-7 bg-primary rounded-full flex items-center justify-center shrink-0 self-end">
                      <Bot className="w-3.5 h-3.5 text-primary-foreground" />
                    </div>
                  )}
                  <div
                    className={`rounded-lg p-3 max-w-[80%] ${
                      message.isBot
                        ? 'bg-muted text-foreground'
                        : 'bg-primary text-primary-foreground'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    <span className="text-[10px] opacity-50 mt-1 block text-right">
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {!message.isBot && (
                    <div className="w-7 h-7 bg-secondary rounded-full flex items-center justify-center shrink-0 self-end">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))}
              {sendMessageMutation.isPending && (
                <div className="flex gap-2">
                  <div className="w-7 h-7 bg-primary rounded-full flex items-center justify-center shrink-0">
                    <Bot className="w-3.5 h-3.5 text-primary-foreground" />
                  </div>
                  <div className="bg-muted rounded-lg p-3">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                </div>
              )}
            </CardContent>
          </ScrollArea>

          {/* Quick Actions - Grid layout for proper alignment */}
          <div className="p-4 pt-2 border-t shrink-0">
            <p className="text-xs text-muted-foreground mb-2">Choose a question:</p>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((action, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="text-xs h-auto py-2 px-2 justify-start text-left whitespace-normal"
                  onClick={() => handleQuickAction(action)}
                  disabled={sendMessageMutation.isPending}
                >
                  {action}
                </Button>
              ))}
            </div>
          </div>
        </>
        
      )}
    </Card>
  )
}
