import { Header, Footer } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateAnalysis } from '@workspace/api-client-react';
import { useState, useRef } from 'react';
import { useLocation } from 'wouter';
import { Upload, X, Loader2, FileText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { parseCvFile } from '@/lib/parse-cv';

export default function Analyse() {
  const [step, setStep] = useState<1 | 2>(1);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Step 1 State
  const [cvText, setCvText] = useState('');
  const [linkedInUrl, setLinkedInUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 2 State
  const [inputMode, setInputMode] = useState<'jd' | 'company'>('jd');
  const [jobDescription, setJobDescription] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [roleName, setRoleName] = useState('');

  const createAnalysis = useCreateAnalysis();

  const [isParsing, setIsParsing] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    try {
      const text = await parseCvFile(file);
      if (!text || text.trim().length < 50) {
        toast({ title: 'Could not read file', description: 'The file appears to be empty or unreadable. Try pasting your CV text instead.', variant: 'destructive' });
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      setFileName(file.name);
      setCvText(text);
    } catch (err) {
      toast({ title: 'Upload failed', description: err instanceof Error ? err.message : 'Could not read file. Try pasting your CV text instead.', variant: 'destructive' });
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setIsParsing(false);
    }
  };

  const handleNext = () => {
    if (!cvText.trim() || cvText.trim().length < 50) {
      toast({ title: 'CV required', description: 'Please upload a .txt CV file or paste your CV text (minimum 50 characters).', variant: 'destructive' });
      return;
    }
    setStep(2);
  };

  const handleSubmit = () => {
    if (inputMode === 'jd' && !jobDescription.trim()) {
      toast({ title: 'Input required', description: 'Please provide a job description.', variant: 'destructive' });
      return;
    }
    if (inputMode === 'company' && (!companyName.trim() || !roleName.trim())) {
      toast({ title: 'Input required', description: 'Please provide company and role name.', variant: 'destructive' });
      return;
    }

    createAnalysis.mutate({
      data: {
        cvText: cvText.trim(),
        linkedInUrl: linkedInUrl.trim() || null,
        jobDescription: inputMode === 'jd' ? jobDescription.trim() : null,
        companyName: inputMode === 'company' ? companyName.trim() : null,
        roleName: inputMode === 'company' ? roleName.trim() : null,
      }
    }, {
      onSuccess: (data) => {
        setLocation(`/report/${data.id}`);
      },
      onError: () => {
        toast({ title: 'Analysis failed', description: 'There was an error processing your request.', variant: 'destructive' });
      }
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Header step={`Step 0${step}`} />
      
      <main className="flex-1 flex flex-col items-center py-16 px-6 max-w-[800px] w-full mx-auto">
        {createAnalysis.isPending ? (
          <div className="flex-1 flex flex-col items-center justify-center w-full text-center space-y-8 animate-in fade-in duration-500">
            <Loader2 className="w-16 h-16 animate-spin text-primary mx-auto" strokeWidth={1} />
            <div>
              <h2 className="font-serif text-3xl font-bold mb-4">Analysing your fit...</h2>
              <p className="text-muted-foreground max-w-md mx-auto">
                Parsing history, cross-referencing demands, and preparing your brutal editorial briefing. This usually takes 60–90 seconds.
              </p>
            </div>
            <div className="w-64 h-1 bg-border relative overflow-hidden">
              <div className="absolute top-0 bottom-0 left-0 bg-primary animate-[marquee_2s_ease-in-out_infinite] w-1/2"></div>
            </div>
          </div>
        ) : (
          <div className="w-full space-y-12 animate-in slide-in-from-bottom-4 duration-500">
            <div className="space-y-4">
              <h1 className="font-serif text-4xl md:text-5xl font-bold text-foreground">
                {step === 1 ? "Your story." : "The target."}
              </h1>
              <p className="text-lg text-muted-foreground">
                {step === 1 
                  ? "Upload your resume or paste your text. We need the raw material of your career." 
                  : "Give us the job description or company and role. We'll uncover what they're hiding."}
              </p>
            </div>

            {step === 1 ? (
              <div className="space-y-8">
                <div className="space-y-4">
                  <Label className="font-sans text-xs font-bold tracking-[0.1em] uppercase text-foreground/80">CV / Resume</Label>
                  <Card className="rounded-none border-border shadow-none">
                    <CardContent className="p-6 space-y-4">
                      {isParsing ? (
                        <div className="border-2 border-dashed border-border p-8 text-center">
                          <Loader2 className="w-6 h-6 text-muted-foreground mx-auto mb-4 animate-spin" />
                          <p className="text-sm font-medium">Reading your CV...</p>
                        </div>
                      ) : fileName ? (
                        <div className="flex items-center justify-between bg-muted/50 border border-border p-4">
                          <div className="flex items-center gap-3">
                            <FileText className="w-5 h-5 text-muted-foreground" />
                            <span className="font-medium text-sm">{fileName}</span>
                          </div>
                          <Button variant="ghost" size="icon" onClick={() => { setFileName(''); setCvText(''); }}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : (
                        <div 
                          className="border-2 border-dashed border-border p-8 text-center hover:bg-muted/30 transition-colors cursor-pointer"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-4" />
                          <p className="text-sm font-medium mb-1">Click to upload PDF, DOCX, or TXT</p>
                          <p className="text-xs text-muted-foreground">Or paste text below</p>
                          <input 
                            type="file" 
                            className="hidden" 
                            ref={fileInputRef} 
                            accept=".pdf,.docx,.txt" 
                            onChange={handleFileUpload}
                          />
                        </div>
                      )}
                      
                      {!fileName && (
                        <div>
                          <div className="text-center text-xs text-muted-foreground font-semibold uppercase tracking-widest my-4">OR</div>
                          <Textarea 
                            placeholder="Paste your CV text here..." 
                            className="min-h-[200px] rounded-none border-border font-mono text-xs resize-y"
                            value={cvText}
                            onChange={(e) => setCvText(e.target.value)}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                <div className="space-y-4">
                  <Label className="font-sans text-xs font-bold tracking-[0.1em] uppercase text-foreground/80">LinkedIn URL (Optional)</Label>
                  <Input 
                    placeholder="https://linkedin.com/in/yourprofile" 
                    className="rounded-none border-border h-12"
                    value={linkedInUrl}
                    onChange={(e) => setLinkedInUrl(e.target.value)}
                  />
                </div>

                <div className="flex justify-end pt-4">
                  <Button onClick={handleNext} size="lg" className="h-14 px-10 rounded-none font-semibold tracking-widest uppercase text-xs">
                    Next Step
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="flex gap-4 border-b border-border mb-6">
                  <button 
                    className={`pb-3 text-xs font-bold tracking-widest uppercase border-b-2 transition-colors ${inputMode === 'jd' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                    onClick={() => setInputMode('jd')}
                  >
                    Paste Job Description
                  </button>
                  <button 
                    className={`pb-3 text-xs font-bold tracking-widest uppercase border-b-2 transition-colors ${inputMode === 'company' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                    onClick={() => setInputMode('company')}
                  >
                    Company & Role
                  </button>
                </div>

                {inputMode === 'jd' ? (
                  <div className="space-y-4">
                    <Label className="font-sans text-xs font-bold tracking-[0.1em] uppercase text-foreground/80">Full Job Description</Label>
                    <Textarea 
                      placeholder="Paste the full job description here..." 
                      className="min-h-[300px] rounded-none border-border text-sm resize-y leading-relaxed"
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <Label className="font-sans text-xs font-bold tracking-[0.1em] uppercase text-foreground/80">Company Name</Label>
                      <Input 
                        placeholder="e.g. Stripe, Acme Corp" 
                        className="rounded-none border-border h-12"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-4">
                      <Label className="font-sans text-xs font-bold tracking-[0.1em] uppercase text-foreground/80">Role Title</Label>
                      <Input 
                        placeholder="e.g. Senior Frontend Engineer" 
                        className="rounded-none border-border h-12"
                        value={roleName}
                        onChange={(e) => setRoleName(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => setStep(1)} size="lg" className="h-14 px-8 rounded-none font-semibold tracking-widest uppercase text-xs border-border">
                    Back
                  </Button>
                  <Button onClick={handleSubmit} size="lg" className="h-14 px-10 rounded-none font-semibold tracking-widest uppercase text-xs">
                    Analyse Fit
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
