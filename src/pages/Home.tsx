import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, type NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  MessageSquare,
  Send,
  Loader2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  FileText,
  Clock,
  DollarSign,
  User,
  Calendar,
  Home as HomeIcon,
  History,
  ChevronRight,
  Download,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Shield,
  Database,
  Search,
  Filter
} from 'lucide-react'
import { cn } from '@/lib/utils'

// =============================================================================
// AGENT IDs - From orchestrator
// =============================================================================
const AGENTS = {
  CUSTOMER_INTAKE: '696151c3c57d451439d4cf1a',
  DISPUTE_COORDINATOR: '69615195c57d451439d4ceff',
  TRANSACTION_DATA: '6961515ac57d451439d4cef6',
  SOP_COMPLIANCE: '69615171d09b5523633446db',
  DECISION_PRESENTATION: '696151e4d09b552363344705'
}

// =============================================================================
// TypeScript Interfaces - From actual test responses
// =============================================================================

// Customer Intake Agent Response
interface CaseSummary {
  case_id: string
  customer_id: string
  customer_name: string
  dispute_date: string
  dispute_type: string
}

interface TransactionDetails {
  transaction_id: string
  transaction_date: string
  merchant_name: string
  amount: number
  currency: string
  description: string
}

interface DisputeInformation {
  dispute_reason: string
  customer_explanation: string
  expected_resolution: string
  supporting_documents: string[]
  previous_contact_attempts: number
}

interface SentimentAnalysis {
  customer_tone: string
  urgency_level: string
  satisfaction_risk: string
}

interface CustomerIntakeResult {
  case_summary: CaseSummary
  transaction_details: TransactionDetails
  dispute_information: DisputeInformation
  sentiment_analysis: SentimentAnalysis
  next_action: string
  case_ready_for_analysis: boolean
}

// Transaction Data Agent Response
interface TransactionRecord {
  transaction_id: string
  date: string
  merchant_name: string
  amount: number
  transaction_type: string
  status: string
}

interface MerchantDetails {
  merchant_name: string
  merchant_id: string
  merchant_category: string
  previous_disputes: number
}

interface AccountHistory {
  account_age_days: number
  total_transactions: number
  average_transaction_amount: number
  previous_disputes: number
}

interface TransactionDataResult {
  transaction_records: TransactionRecord[]
  merchant_details: MerchantDetails
  account_history: AccountHistory
  sql_query_executed: string
  records_found: number
}

// SOP Compliance Agent Response
interface SOPReference {
  sop_id: string
  sop_section: string
  citation: string
  relevance: string
}

interface SOPComplianceResult {
  compliance_status: string
  eligibility_determination: string
  policy_violations: any[]
  sop_references: SOPReference[]
  recommendation: string
  reasoning: string
  confidence_score: number
}

// Dispute Analysis Coordinator Response
interface TransactionFindings {
  total_records_analyzed: number
  relevant_transactions: number
  merchant_risk_level: string
  account_standing: string
}

interface ComplianceFindings {
  sop_compliance: string
  eligibility: string
  policy_violations_count: number
  recommendation: string
}

interface DisputeCoordinatorResult {
  case_id: string
  preliminary_decision: string
  decision_confidence: number
  transaction_findings: TransactionFindings
  compliance_findings: ComplianceFindings
  aggregated_analysis: string
  next_steps: string[]
  requires_manual_review: boolean
}

// Decision Presentation Agent Response
interface DetailedExplanation {
  why_decision_made: string
  supporting_evidence: string[]
  policy_basis: string
  transaction_analysis: string
}

interface FinancialImpact {
  disputed_amount: number
  amount_credited: number
  amount_denied: number
  processing_timeline: string
}

interface NextSteps {
  customer_actions: string[]
  bank_actions: string[]
  appeal_options: string | null
  estimated_resolution_date: string
}

interface CustomerCommunication {
  tone: string
  key_message: string
  contact_information: string
}

interface DecisionPresentationResult {
  final_decision: string
  decision_summary: string
  detailed_explanation: DetailedExplanation
  financial_impact: FinancialImpact
  next_steps: NextSteps
  customer_communication: CustomerCommunication
  case_closure_status: string
}

// Chat Message
interface ChatMessage {
  role: 'user' | 'agent' | 'system'
  content: string
  timestamp: Date
}

// App Screen Types
type Screen = 'home' | 'chat' | 'analysis' | 'decision' | 'history'

// Sample Dispute Data
interface SampleDispute {
  id: string
  date: string
  amount: number
  merchant: string
  status: 'approved' | 'denied' | 'pending'
  reason: string
  summary: string
}

const SAMPLE_DISPUTES: SampleDispute[] = [
  {
    id: 'CS-20240115-0001',
    date: '2024-01-15',
    amount: 299,
    merchant: 'TechStore',
    status: 'approved',
    reason: 'Non-delivery',
    summary: 'Package marked as delivered but not received at address'
  },
  {
    id: 'CS-20240122-0002',
    date: '2024-01-22',
    amount: 1250,
    merchant: 'OnlineRetail',
    status: 'approved',
    reason: 'Unauthorized charge',
    summary: 'Customer did not authorize this transaction'
  },
  {
    id: 'CS-20240205-0003',
    date: '2024-02-05',
    amount: 85,
    merchant: 'StreamingService',
    status: 'denied',
    reason: 'Subscription dispute',
    summary: 'Customer disputes recurring subscription charge'
  },
  {
    id: 'CS-20240210-0004',
    date: '2024-02-10',
    amount: 450,
    merchant: 'FurnitureStore',
    status: 'pending',
    reason: 'Product quality',
    summary: 'Item received damaged, merchant not responding'
  }
]

// =============================================================================
// Main Component
// =============================================================================

export default function Home() {
  // Navigation State
  const [currentScreen, setCurrentScreen] = useState<Screen>('home')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId] = useState(`session-${Date.now()}`)
  const [userId] = useState(`user-${Date.now()}`)

  // Case State
  const [caseData, setCaseData] = useState<CustomerIntakeResult | null>(null)
  const [analysisData, setAnalysisData] = useState<DisputeCoordinatorResult | null>(null)
  const [decisionData, setDecisionData] = useState<DecisionPresentationResult | null>(null)

  // Analysis Progress
  const [analysisStep, setAnalysisStep] = useState(0)
  const [analysisProgress, setAnalysisProgress] = useState(0)

  // History Filters
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Right Panel State
  const [rightPanelOpen, setRightPanelOpen] = useState(true)

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // =============================================================================
  // Chat Functions
  // =============================================================================

  const startNewDispute = () => {
    setCurrentScreen('chat')
    setMessages([
      {
        role: 'agent',
        content: 'Hello! I\'m here to help you file a credit card dispute. To get started, please provide the following information:\n\n1. Transaction date\n2. Merchant name\n3. Transaction amount\n4. What happened (describe the issue)',
        timestamp: new Date()
      }
    ])
    setCaseData(null)
    setAnalysisData(null)
    setDecisionData(null)
  }

  const handleSendMessage = useCallback(async () => {
    if (!inputMessage.trim() || isLoading) return

    const userMessage: ChatMessage = {
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    const messageToSend = inputMessage
    setInputMessage('')
    setIsLoading(true)

    try {
      const result = await callAIAgent(
        messageToSend,
        AGENTS.CUSTOMER_INTAKE,
        { user_id: userId, session_id: sessionId }
      )

      if (result.success && result.response.status === 'success') {
        const intakeResult = result.response.result as CustomerIntakeResult

        // Store case data
        setCaseData(intakeResult)

        // Add agent response
        const agentMessage: ChatMessage = {
          role: 'agent',
          content: intakeResult.next_action === 'request_additional_info'
            ? 'Thank you for that information. To complete your dispute filing, please provide any additional details or documents that might support your case.'
            : 'Thank you! I have all the information needed. Your case has been created and is ready for analysis.',
          timestamp: new Date()
        }
        setMessages(prev => [...prev, agentMessage])
      } else {
        setMessages(prev => [...prev, {
          role: 'system',
          content: 'I encountered an error processing your message. Please try again.',
          timestamp: new Date()
        }])
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'system',
        content: 'Network error. Please check your connection and try again.',
        timestamp: new Date()
      }])
    } finally {
      setIsLoading(false)
    }
  }, [inputMessage, isLoading, userId, sessionId])

  const submitForAnalysis = async () => {
    if (!caseData) return

    setCurrentScreen('analysis')
    setAnalysisStep(0)
    setAnalysisProgress(0)

    // Simulate progress through analysis steps
    const steps = [
      { label: 'Intake Complete', duration: 500 },
      { label: 'Fetching Records', duration: 2000 },
      { label: 'Evaluating Policy', duration: 2000 },
      { label: 'Preparing Decision', duration: 1500 }
    ]

    for (let i = 0; i < steps.length; i++) {
      setAnalysisStep(i)
      setAnalysisProgress((i / steps.length) * 100)
      await new Promise(resolve => setTimeout(resolve, steps[i].duration))
    }

    setAnalysisProgress(100)

    // Call the coordinator agent
    try {
      const caseSummary = `Case Summary: Transaction Date: ${caseData.transaction_details.transaction_date}, Amount: $${caseData.transaction_details.amount}, Merchant: ${caseData.transaction_details.merchant_name}, Dispute Reason: ${caseData.dispute_information.dispute_reason}, Details: ${caseData.dispute_information.customer_explanation}`

      const result = await callAIAgent(
        caseSummary,
        AGENTS.DISPUTE_COORDINATOR,
        { user_id: userId, session_id: sessionId }
      )

      if (result.success && result.response.status === 'success') {
        const coordinatorResult = result.response.result as DisputeCoordinatorResult
        setAnalysisData(coordinatorResult)

        // Simulate getting final decision
        await new Promise(resolve => setTimeout(resolve, 1000))

        const decisionResult = await callAIAgent(
          `Decision Package: Transaction confirmed $${caseData.transaction_details.amount} ${caseData.transaction_details.merchant_name} ${caseData.transaction_details.transaction_date}. Recommendation: ${coordinatorResult.preliminary_decision.toUpperCase()}`,
          AGENTS.DECISION_PRESENTATION,
          { user_id: userId, session_id: sessionId }
        )

        if (decisionResult.success && decisionResult.response.status === 'success') {
          const finalDecision = decisionResult.response.result as DecisionPresentationResult
          setDecisionData(finalDecision)
          setCurrentScreen('decision')
        }
      }
    } catch (error) {
      console.error('Analysis error:', error)
    }
  }

  // =============================================================================
  // UI Components - Defined Inline
  // =============================================================================

  function Sidebar() {
    return (
      <div className={cn(
        "fixed left-0 top-0 h-full bg-[#1a365d] text-white transition-all duration-300 z-50",
        sidebarOpen ? "w-64" : "w-16"
      )}>
        <div className="flex flex-col h-full">
          {/* Logo/Header */}
          <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
            {sidebarOpen && (
              <div className="flex items-center gap-2">
                <Shield className="h-6 w-6 text-[#0d9488]" />
                <span className="font-bold text-lg">DisputeHub</span>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-white hover:bg-white/10"
            >
              {sidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2">
            <button
              onClick={() => setCurrentScreen('home')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors",
                currentScreen === 'home' ? "bg-[#0d9488] text-white" : "hover:bg-white/10"
              )}
            >
              <HomeIcon className="h-5 w-5" />
              {sidebarOpen && <span>Home</span>}
            </button>

            <button
              onClick={() => setCurrentScreen('history')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors",
                currentScreen === 'history' ? "bg-[#0d9488] text-white" : "hover:bg-white/10"
              )}
            >
              <History className="h-5 w-5" />
              {sidebarOpen && <span>Dispute History</span>}
            </button>
          </nav>

          {/* User Profile */}
          <div className="p-4 border-t border-white/10">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback className="bg-[#0d9488]">
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              {sidebarOpen && (
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">Customer Portal</div>
                  <div className="text-xs text-white/60 truncate">Secure Session</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  function HomeScreen() {
    return (
      <div className="flex items-center justify-center min-h-screen p-8">
        <Card className="max-w-2xl w-full border-[#0d9488]/20">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-[#0d9488]/10 flex items-center justify-center">
              <Shield className="h-8 w-8 text-[#0d9488]" />
            </div>
            <CardTitle className="text-3xl text-[#1a365d]">Credit Card Dispute Resolution</CardTitle>
            <CardDescription className="text-lg">
              Fast, secure, and transparent dispute processing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-[#0d9488]">24/7</div>
                <div className="text-sm text-gray-600">Availability</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#0d9488]">5-7</div>
                <div className="text-sm text-gray-600">Days Average</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#0d9488]">95%</div>
                <div className="text-sm text-gray-600">Success Rate</div>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <h3 className="font-semibold text-[#1a365d]">How it works:</h3>
              <div className="space-y-2">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#0d9488] text-white flex items-center justify-center text-sm shrink-0">1</div>
                  <div className="text-sm text-gray-700">Describe your dispute in the chat interface</div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#0d9488] text-white flex items-center justify-center text-sm shrink-0">2</div>
                  <div className="text-sm text-gray-700">Our AI analyzes transaction records and policy compliance</div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#0d9488] text-white flex items-center justify-center text-sm shrink-0">3</div>
                  <div className="text-sm text-gray-700">Receive a detailed decision with full transparency</div>
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button
              onClick={startNewDispute}
              className="w-full bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
              size="lg"
            >
              <MessageSquare className="mr-2 h-5 w-5" />
              Start New Dispute
            </Button>
          </CardFooter>
        </Card>
      </div>
    )
  }

  function ChatScreen() {
    return (
      <div className="flex h-screen">
        {/* Chat Area */}
        <div className={cn("flex-1 flex flex-col", rightPanelOpen && caseData ? "mr-80" : "")}>
          {/* Chat Header */}
          <div className="h-16 border-b bg-white flex items-center justify-between px-6">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-[#0d9488]" />
              <div>
                <h2 className="font-semibold text-[#1a365d]">Dispute Chat</h2>
                <p className="text-xs text-gray-500">Powered by AI Assistant</p>
              </div>
            </div>
            {caseData && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRightPanelOpen(!rightPanelOpen)}
              >
                {rightPanelOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </Button>
            )}
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-6">
            <div className="space-y-4 max-w-3xl mx-auto">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "flex gap-3",
                    msg.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  {msg.role !== 'user' && (
                    <Avatar className="shrink-0">
                      <AvatarFallback className="bg-[#0d9488] text-white">
                        <MessageSquare className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div
                    className={cn(
                      "rounded-lg px-4 py-3 max-w-md",
                      msg.role === 'user'
                        ? "bg-[#0d9488] text-white"
                        : msg.role === 'system'
                        ? "bg-red-50 text-red-900 border border-red-200"
                        : "bg-gray-100 text-gray-900"
                    )}
                  >
                    <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                    <div className={cn(
                      "text-xs mt-1",
                      msg.role === 'user' ? "text-white/70" : "text-gray-500"
                    )}>
                      {msg.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                  {msg.role === 'user' && (
                    <Avatar className="shrink-0">
                      <AvatarFallback className="bg-[#1a365d] text-white">
                        <User className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3">
                  <Avatar className="shrink-0">
                    <AvatarFallback className="bg-[#0d9488] text-white">
                      <MessageSquare className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-gray-100 rounded-lg px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0d9488]" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Input Area */}
          <div className="border-t bg-white p-4">
            <div className="max-w-3xl mx-auto flex gap-2">
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSendMessage()
                  }
                }}
                placeholder="Describe your dispute..."
                className="resize-none"
                rows={2}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() || isLoading}
                className="bg-[#0d9488] hover:bg-[#0d9488]/90"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Case Summary Panel */}
        {caseData && rightPanelOpen && (
          <div className="fixed right-0 top-16 h-[calc(100vh-4rem)] w-80 border-l bg-gray-50 overflow-auto">
            <div className="p-4 space-y-4">
              <div>
                <h3 className="font-semibold text-[#1a365d] mb-3">Case Summary</h3>
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div>
                      <div className="text-xs text-gray-500">Case ID</div>
                      <div className="font-mono text-sm">{caseData.case_summary.case_id}</div>
                    </div>
                    <Separator />
                    <div>
                      <div className="text-xs text-gray-500">Transaction Date</div>
                      <div className="text-sm">{caseData.transaction_details.transaction_date}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Merchant</div>
                      <div className="text-sm font-medium">{caseData.transaction_details.merchant_name}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Amount</div>
                      <div className="text-lg font-bold text-[#0d9488]">
                        ${caseData.transaction_details.amount.toFixed(2)} {caseData.transaction_details.currency}
                      </div>
                    </div>
                    <Separator />
                    <div>
                      <div className="text-xs text-gray-500">Dispute Type</div>
                      <Badge variant="outline" className="mt-1">
                        {caseData.case_summary.dispute_type.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Reason</div>
                      <div className="text-sm">{caseData.dispute_information.dispute_reason}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Urgency</div>
                      <Badge
                        variant={
                          caseData.sentiment_analysis.urgency_level === 'high'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {caseData.sentiment_analysis.urgency_level}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {caseData.case_ready_for_analysis && (
                <Button
                  onClick={submitForAnalysis}
                  className="w-full bg-[#0d9488] hover:bg-[#0d9488]/90"
                >
                  Submit for Analysis
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  function AnalysisScreen() {
    const steps = [
      { label: 'Intake Complete', icon: CheckCircle, complete: analysisStep >= 0 },
      { label: 'Fetching Records', icon: Database, complete: analysisStep >= 1 },
      { label: 'Evaluating Policy', icon: Shield, complete: analysisStep >= 2 },
      { label: 'Preparing Decision', icon: FileText, complete: analysisStep >= 3 }
    ]

    return (
      <div className="flex items-center justify-center min-h-screen p-8">
        <Card className="max-w-2xl w-full">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl text-[#1a365d]">Analyzing Your Dispute</CardTitle>
            <CardDescription>
              Our AI is reviewing your case against transaction records and compliance policies
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {caseData && (
              <Alert className="border-[#0d9488]/20 bg-[#0d9488]/5">
                <FileText className="h-4 w-4 text-[#0d9488]" />
                <AlertDescription>
                  <div className="font-medium text-sm">Case: {caseData.case_summary.case_id}</div>
                  <div className="text-xs text-gray-600 mt-1">
                    ${caseData.transaction_details.amount} - {caseData.transaction_details.merchant_name}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-4">
              {steps.map((step, idx) => {
                const Icon = step.icon
                return (
                  <div key={idx} className="flex items-center gap-4">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                        step.complete
                          ? "bg-[#0d9488] text-white"
                          : "bg-gray-200 text-gray-400"
                      )}
                    >
                      {step.complete ? (
                        <Icon className="h-5 w-5" />
                      ) : (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className={cn(
                        "font-medium",
                        step.complete ? "text-[#1a365d]" : "text-gray-500"
                      )}>
                        {step.label}
                      </div>
                      {analysisStep === idx && !step.complete && (
                        <div className="text-xs text-gray-500 mt-1">Processing...</div>
                      )}
                    </div>
                    {step.complete && (
                      <CheckCircle className="h-5 w-5 text-[#0d9488]" />
                    )}
                  </div>
                )
              })}
            </div>

            <div className="space-y-2">
              <Progress value={analysisProgress} className="h-2" />
              <div className="text-xs text-center text-gray-500">
                {analysisProgress.toFixed(0)}% Complete
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  function DecisionScreen() {
    if (!decisionData) return null

    const isApproved = decisionData.final_decision === 'approved'

    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Decision Banner */}
          <Card className={cn(
            "border-2",
            isApproved ? "border-green-500 bg-green-50" : "border-red-500 bg-red-50"
          )}>
            <CardContent className="p-8 text-center">
              <div className="mx-auto mb-4 w-16 h-16 rounded-full flex items-center justify-center"
                style={{ backgroundColor: isApproved ? 'rgb(34, 197, 94, 0.2)' : 'rgb(239, 68, 68, 0.2)' }}
              >
                {isApproved ? (
                  <CheckCircle className="h-10 w-10 text-green-600" />
                ) : (
                  <XCircle className="h-10 w-10 text-red-600" />
                )}
              </div>
              <h1 className={cn(
                "text-3xl font-bold mb-2",
                isApproved ? "text-green-900" : "text-red-900"
              )}>
                Dispute {isApproved ? 'Approved' : 'Denied'}
              </h1>
              <p className={cn(
                "text-lg",
                isApproved ? "text-green-700" : "text-red-700"
              )}>
                {decisionData.decision_summary}
              </p>
            </CardContent>
          </Card>

          {/* Financial Impact */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-[#0d9488]" />
                Financial Impact
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <div className="text-sm text-gray-500">Disputed Amount</div>
                  <div className="text-2xl font-bold text-[#1a365d]">
                    ${decisionData.financial_impact.disputed_amount}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-500">Amount Credited</div>
                  <div className="text-2xl font-bold text-green-600">
                    ${decisionData.financial_impact.amount_credited}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-500">Processing Time</div>
                  <div className="text-lg font-semibold text-gray-700">
                    {decisionData.financial_impact.processing_timeline}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Reasoning */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#0d9488]" />
                Decision Reasoning
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">Why This Decision Was Made</h4>
                <p className="text-sm text-gray-600">
                  {decisionData.detailed_explanation.why_decision_made}
                </p>
              </div>

              <Separator />

              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">Supporting Evidence</h4>
                <ul className="space-y-2">
                  {decisionData.detailed_explanation.supporting_evidence.map((evidence, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <CheckCircle className="h-4 w-4 text-[#0d9488] shrink-0 mt-0.5" />
                      <span className="text-gray-600">{evidence}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Separator />

              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">Policy Basis</h4>
                <p className="text-sm text-gray-600">
                  {decisionData.detailed_explanation.policy_basis}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Transaction Analysis */}
          {analysisData && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-[#0d9488]" />
                  Transaction Records
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      <TableHead>Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">Records Analyzed</TableCell>
                      <TableCell>{analysisData.transaction_findings.total_records_analyzed}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Relevant Transactions</TableCell>
                      <TableCell>{analysisData.transaction_findings.relevant_transactions}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Merchant Risk Level</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {analysisData.transaction_findings.merchant_risk_level}
                        </Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Account Standing</TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {analysisData.transaction_findings.account_standing}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>

                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Analysis Summary</h4>
                  <p className="text-sm text-gray-600">{analysisData.aggregated_analysis}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* SOP Citations */}
          {analysisData && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-[#0d9488]" />
                  Policy Compliance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <div className="text-sm text-gray-500">Compliance Status</div>
                    <Badge className="mt-1">
                      {analysisData.compliance_findings.sop_compliance}
                    </Badge>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500">Eligibility</div>
                    <Badge className="mt-1" variant="secondary">
                      {analysisData.compliance_findings.eligibility}
                    </Badge>
                  </div>
                </div>

                {analysisData.next_steps && analysisData.next_steps.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Compliance Review Steps</h4>
                    <ul className="space-y-2">
                      {analysisData.next_steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm">
                          <div className="w-5 h-5 rounded-full bg-[#0d9488] text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                            {idx + 1}
                          </div>
                          <span className="text-gray-600">{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Next Steps */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#0d9488]" />
                Next Steps
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">What You Need To Do</h4>
                <ul className="space-y-2">
                  {decisionData.next_steps.customer_actions.map((action, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <ChevronRight className="h-4 w-4 text-[#0d9488] shrink-0 mt-0.5" />
                      <span className="text-gray-600">{action}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Separator />

              <div>
                <h4 className="font-semibold text-sm text-gray-700 mb-2">What We Will Do</h4>
                <ul className="space-y-2">
                  {decisionData.next_steps.bank_actions.map((action, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <ChevronRight className="h-4 w-4 text-[#0d9488] shrink-0 mt-0.5" />
                      <span className="text-gray-600">{action}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {decisionData.next_steps.estimated_resolution_date && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-[#0d9488]" />
                    <span className="text-gray-600">
                      Estimated Resolution: {decisionData.next_steps.estimated_resolution_date}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card className="border-[#0d9488]/20 bg-[#0d9488]/5">
            <CardContent className="p-4">
              <p className="text-sm text-gray-700">
                {decisionData.customer_communication.key_message}
              </p>
              <p className="text-sm text-gray-600 mt-2">
                {decisionData.customer_communication.contact_information}
              </p>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                const content = JSON.stringify(decisionData, null, 2)
                const blob = new Blob([content], { type: 'application/json' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = `dispute-decision-${Date.now()}.json`
                a.click()
              }}
            >
              <Download className="mr-2 h-4 w-4" />
              Download Report
            </Button>
            <Button
              onClick={() => {
                setCurrentScreen('home')
                setMessages([])
                setCaseData(null)
                setAnalysisData(null)
                setDecisionData(null)
              }}
              variant="outline"
            >
              Start New Dispute
            </Button>
          </div>
        </div>
      </div>
    )
  }

  function HistoryScreen() {
    const filteredDisputes = SAMPLE_DISPUTES.filter(dispute => {
      const matchesStatus = statusFilter === 'all' || dispute.status === statusFilter
      const matchesSearch = searchQuery === '' ||
        dispute.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
        dispute.reason.toLowerCase().includes(searchQuery.toLowerCase()) ||
        dispute.id.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesStatus && matchesSearch
    })

    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-[#1a365d]">Dispute History</h1>
              <p className="text-gray-600 mt-1">View and track all your disputes</p>
            </div>
            <Button onClick={startNewDispute} className="bg-[#0d9488] hover:bg-[#0d9488]/90">
              <MessageSquare className="mr-2 h-4 w-4" />
              New Dispute
            </Button>
          </div>

          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search disputes..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-48">
                    <Filter className="mr-2 h-4 w-4" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="denied">Denied</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Disputes List */}
          <div className="space-y-4">
            {filteredDisputes.map((dispute) => (
              <Card key={dispute.id} className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-lg text-[#1a365d]">{dispute.merchant}</h3>
                        <Badge
                          variant={
                            dispute.status === 'approved'
                              ? 'default'
                              : dispute.status === 'denied'
                              ? 'destructive'
                              : 'secondary'
                          }
                          className={cn(
                            dispute.status === 'approved' && 'bg-green-500 hover:bg-green-600'
                          )}
                        >
                          {dispute.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm mb-3">
                        <div>
                          <span className="text-gray-500">Case ID:</span>
                          <span className="ml-2 font-mono">{dispute.id}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Date:</span>
                          <span className="ml-2">{dispute.date}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Amount:</span>
                          <span className="ml-2 font-semibold">${dispute.amount}</span>
                        </div>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-500">Reason:</span>
                        <span className="ml-2">{dispute.reason}</span>
                      </div>
                      <p className="text-sm text-gray-600 mt-2">{dispute.summary}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gray-400 shrink-0 ml-4" />
                  </div>
                </CardContent>
              </Card>
            ))}

            {filteredDisputes.length === 0 && (
              <Card>
                <CardContent className="p-12 text-center">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No disputes found</h3>
                  <p className="text-gray-600 mb-4">
                    Try adjusting your filters or start a new dispute
                  </p>
                  <Button onClick={startNewDispute} variant="outline">
                    <MessageSquare className="mr-2 h-4 w-4" />
                    Start New Dispute
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    )
  }

  // =============================================================================
  // Main Render
  // =============================================================================

  return (
    <div className="min-h-screen bg-white">
      <Sidebar />
      <div className={cn("transition-all duration-300", sidebarOpen ? "ml-64" : "ml-16")}>
        {currentScreen === 'home' && <HomeScreen />}
        {currentScreen === 'chat' && <ChatScreen />}
        {currentScreen === 'analysis' && <AnalysisScreen />}
        {currentScreen === 'decision' && <DecisionScreen />}
        {currentScreen === 'history' && <HistoryScreen />}
      </div>
    </div>
  )
}
