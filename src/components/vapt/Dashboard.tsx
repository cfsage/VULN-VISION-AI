"use client"

import { useState } from "react"
import { Shield, Zap, FileText, Download, Trash2, Search, Activity, Cpu, Code2, ShieldCheck, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { VulnerabilityCard } from "./VulnerabilityCard"
import { aiPoweredVulnerabilityAnalysis } from "@/ai/flows/ai-powered-vulnerability-analysis"
import { contextAwareRemediationAndImpact } from "@/ai/flows/context-aware-remediation-and-impact"
import type { ContextAwareRemediationAndImpactOutput } from "@/ai/flows/context-aware-remediation-and-impact"
import { useToast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

const LANGUAGES = ["Node.js", "Python", "Java", "TypeScript", "Go", "C#", "PHP", "Other"]

export function Dashboard() {
  const [input, setInput] = useState("")
  const [language, setLanguage] = useState("Node.js")
  const [isLoading, setIsLoading] = useState(false)
  const [analysisStep, setAnalysisStep] = useState<"idle" | "scanning" | "remediating">("idle")
  const [report, setReport] = useState<ContextAwareRemediationAndImpactOutput | null>(null)
  const { toast } = useToast()

  const handleAnalyze = async () => {
    if (!input.trim()) {
      toast({
        title: "Input required",
        description: "Please provide a security scan or code snippet for analysis.",
        variant: "destructive"
      })
      return
    }

    setIsLoading(true)
    setAnalysisStep("scanning")
    try {
      // Step 1: Perform identification
      const identifyResult = await aiPoweredVulnerabilityAnalysis({ scanDataOrCode: input })
      
      if (!identifyResult.vulnerabilities || identifyResult.vulnerabilities.length === 0) {
        setReport({ remediationReports: [] })
        setAnalysisStep("idle")
        return
      }

      setAnalysisStep("remediating")
      
      // Step 2: Perform deep context-aware remediation
      const detailedResult = await contextAwareRemediationAndImpact({
        scanDataOrCodeSnippet: input,
        projectLanguage: language,
        identifiedVulnerabilities: identifyResult.vulnerabilities.map(v => ({
          description: v.description,
          severity: v.severity
        }))
      })

      setReport(detailedResult)
    } catch (error) {
      console.error(error)
      toast({
        title: "Analysis failed",
        description: "An error occurred while processing the data. The request may have timed out or hit a limit.",
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
      setAnalysisStep("idle")
    }
  }

  const exportReport = () => {
    if (!report) return
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `vuln-vision-report-${new Date().getTime()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col h-screen max-h-screen overflow-hidden bg-background">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b bg-card/50 backdrop-blur-xl z-20">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-headline tracking-tighter uppercase">
              VULN-VISION <span className="text-secondary">AI</span>
            </h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium">
              Enterprise VAPT Pipeline
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Language:</span>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="w-[140px] h-8 text-xs font-code">
                <SelectValue placeholder="Language" />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map(lang => (
                  <SelectItem key={lang} value={lang} className="text-xs font-code">{lang}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="h-6 w-px bg-border" />
          {report && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={exportReport} className="h-8 gap-2 text-xs uppercase tracking-wider font-bold">
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setReport(null)}>
                <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden relative">
        {isLoading && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-md z-50 flex flex-col items-center justify-center">
            <div className="relative w-32 h-32 mb-8">
              <div className="absolute inset-0 rounded-full border-4 border-primary/10 border-t-primary animate-spin"></div>
              <div className="absolute inset-4 rounded-full border-4 border-secondary/10 border-b-secondary animate-spin-slow"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                {analysisStep === 'scanning' ? <Activity className="h-10 w-10 text-primary animate-pulse" /> : <Code2 className="h-10 w-10 text-secondary animate-pulse" />}
              </div>
            </div>
            <div className="text-center space-y-4 max-w-sm w-full px-6">
              <div className="space-y-1">
                <h3 className="text-xl font-bold font-headline uppercase tracking-[0.2em] text-foreground">
                  {analysisStep === 'scanning' ? 'Scanning Vectors' : 'Refining Remediation'}
                </h3>
                <p className="text-xs text-muted-foreground font-code">
                  {analysisStep === 'scanning' 
                    ? 'Extracting vulnerability patterns from input source...' 
                    : `Generating context-aware fixes for ${language}...`}
                </p>
              </div>
              <Progress value={analysisStep === 'scanning' ? 45 : 85} className="h-1.5" />
              <div className="flex justify-between items-center text-[10px] uppercase font-bold text-muted-foreground/60 tracking-widest">
                <span className={analysisStep === 'scanning' ? 'text-primary' : ''}>Phase 1: ID</span>
                <ChevronRight className="h-3 w-3" />
                <span className={analysisStep === 'remediating' ? 'text-secondary' : ''}>Phase 2: Context</span>
                <ChevronRight className="h-3 w-3" />
                <span>Phase 3: Final</span>
              </div>
            </div>
          </div>
        )}

        {/* Input Panel */}
        <div className="w-1/2 flex flex-col border-r bg-zinc-950/20">
          <div className="p-4 border-b flex items-center justify-between bg-card/30">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-primary" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Audit Data Source</h2>
            </div>
            <Badge variant="outline" className="text-[10px] font-code uppercase px-2 py-0 border-primary/30 text-primary/80">
              {language} Context
            </Badge>
          </div>
          <div className="flex-1 relative">
            <Textarea
              className="absolute inset-0 h-full w-full resize-none border-none bg-transparent p-6 font-code text-sm leading-relaxed focus-visible:ring-0 placeholder:text-muted-foreground/20"
              placeholder="// Paste Nmap logs, Zap scans, or source code here...&#10;// VULN-VISION will perform multi-stage deep analysis."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
          <div className="p-6 border-t bg-card/30">
            <Button 
              className="w-full h-12 text-xs font-bold uppercase tracking-[0.2em] gap-3 shadow-lg shadow-primary/10 hover:shadow-primary/30 transition-all border border-primary/50" 
              onClick={handleAnalyze}
              disabled={isLoading || !input.trim()}
            >
              <Zap className="h-4 w-4 fill-current" />
              Execute Deep Audit
            </Button>
          </div>
        </div>

        {/* Report Panel */}
        <div className="w-1/2 flex flex-col bg-background relative overflow-hidden">
          <div className="scanner-line pointer-events-none opacity-20"></div>
          
          <div className="p-4 border-b flex items-center justify-between bg-card/30">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-secondary" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Remediation Intelligence</h2>
            </div>
            {report && report.remediationReports.length > 0 && (
              <Badge variant="secondary" className="text-[10px] font-bold">
                {report.remediationReports.length} Critical Risks Found
              </Badge>
            )}
          </div>

          <ScrollArea className="flex-1">
            <div className="p-6 space-y-6">
              {!report && !isLoading && (
                <div className="flex flex-col items-center justify-center py-24 text-center space-y-6 opacity-30">
                  <div className="p-6 rounded-full bg-muted border border-border relative">
                    <Shield className="h-16 w-16 text-muted-foreground" />
                    <div className="absolute -inset-1 rounded-full border border-dashed border-primary animate-spin-slow"></div>
                  </div>
                  <div>
                    <h3 className="text-lg font-headline font-bold uppercase tracking-[0.2em]">Ready for Analysis</h3>
                    <p className="text-xs max-w-[320px] mx-auto mt-2 font-code">
                      Submit security vectors to initiate the multi-stage VAPT pipeline.
                    </p>
                  </div>
                </div>
              )}

              {report && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-700">
                  {report.remediationReports.map((vuln, i) => (
                    <VulnerabilityCard 
                      key={i} 
                      vuln={{
                        description: vuln.originalDescription,
                        severity: vuln.severity,
                        codeFix: vuln.suggestedFix.code,
                        businessImpact: vuln.businessImpact
                      }} 
                    />
                  ))}
                  
                  {report.remediationReports.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                       <div className="p-4 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                        <ShieldCheck className="h-12 w-12 text-emerald-500" />
                      </div>
                      <h3 className="text-lg font-headline font-bold uppercase tracking-widest text-emerald-500">Security Clearance: Green</h3>
                      <p className="text-sm text-muted-foreground font-code">No critical attack vectors identified in the current context.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-2 border-t bg-card/30 flex items-center justify-between text-[10px] text-muted-foreground font-code uppercase tracking-widest">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>SYSTEM ONLINE</span>
          <div className="h-3 w-px bg-border"></div>
          <span>NODE: SEC-AUDIT-01</span>
        </div>
        <div className="flex items-center gap-4">
          <span>MODEL: GEMINI-2.5-FLASH</span>
          <div className="h-3 w-px bg-border"></div>
          <span>VAPT PIPELINE: V2.1.0</span>
        </div>
      </footer>
    </div>
  )
}
