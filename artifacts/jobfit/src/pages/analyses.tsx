import { Header, Footer } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useListAnalyses } from '@workspace/api-client-react';
import { Link } from 'wouter';
import { ArrowRight, BookmarkCheck, Calendar, Search } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { useState } from 'react';

export default function Analyses() {
  const { data: analyses, isLoading } = useListAnalyses();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'saved'>('all');

  const filteredAnalyses = analyses?.filter(a => {
    const matchesSearch = a.title.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || (filter === 'saved' && a.isSaved);
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Header />
      
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-16">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div>
            <h1 className="font-serif text-5xl font-bold mb-4">My Analyses</h1>
            <p className="text-lg text-muted-foreground">Your catalog of career intelligence.</p>
          </div>
          <Link href="/analyse">
            <Button size="lg" className="h-14 px-8 rounded-none font-semibold tracking-widest uppercase text-xs">
              New Analysis
            </Button>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-center gap-6 mb-10 pb-6 border-b border-border">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search reports..." 
              className="pl-10 rounded-none border-border h-12 bg-muted/20"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button 
              variant={filter === 'all' ? 'default' : 'outline'} 
              className="rounded-none h-12 px-6 flex-1 sm:flex-none uppercase tracking-widest text-xs font-bold"
              onClick={() => setFilter('all')}
            >
              All Reports
            </Button>
            <Button 
              variant={filter === 'saved' ? 'default' : 'outline'} 
              className="rounded-none h-12 px-6 flex-1 sm:flex-none uppercase tracking-widest text-xs font-bold"
              onClick={() => setFilter('saved')}
            >
              <BookmarkCheck className="w-4 h-4 mr-2" />
              Saved
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Skeleton key={i} className="h-64 rounded-none" />
            ))}
          </div>
        ) : filteredAnalyses?.length === 0 ? (
          <div className="text-center py-32 border border-border border-dashed">
            <h3 className="font-serif text-2xl font-bold mb-2">No analyses found</h3>
            <p className="text-muted-foreground mb-6">
              {search || filter === 'saved' ? "Try adjusting your search or filters." : "You haven't run any career intelligence reports yet."}
            </p>
            {(!search && filter === 'all') && (
              <Link href="/analyse">
                <Button className="h-12 px-8 rounded-none uppercase tracking-widest text-xs font-bold">Start First Analysis</Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAnalyses?.map((analysis) => {
              const verdictColorText = 
                analysis.fitVerdict === 'STRONG FIT' ? 'text-verdict-strong' :
                analysis.fitVerdict === 'MODERATE FIT' ? 'text-verdict-moderate' :
                'text-verdict-not-ready';
              
              const verdictColorBg = 
                analysis.fitVerdict === 'STRONG FIT' ? 'bg-verdict-strong' :
                analysis.fitVerdict === 'MODERATE FIT' ? 'bg-verdict-moderate' :
                'bg-verdict-not-ready';

              return (
                <Link key={analysis.id} href={`/report/${analysis.id}`}>
                  <Card className="rounded-none border-border hover:border-foreground/50 transition-colors h-full cursor-pointer flex flex-col relative group">
                    {analysis.isSaved && (
                      <div className="absolute top-4 right-4 z-10">
                        <BookmarkCheck className="w-5 h-5 text-primary" />
                      </div>
                    )}
                    <CardContent className="p-6 md:p-8 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 mb-4 text-xs font-bold tracking-widest uppercase text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        {new Date(analysis.createdAt).toLocaleDateString()}
                      </div>
                      
                      <h3 className="font-serif text-2xl font-bold mb-8 group-hover:text-primary transition-colors line-clamp-2">
                        {analysis.title}
                      </h3>
                      
                      <div className="mt-auto border-t border-border pt-6 flex justify-between items-end">
                        <div>
                          <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-1">
                            Score
                          </div>
                          <div className="flex items-baseline gap-2">
                            <span className="font-serif text-4xl font-bold leading-none">{analysis.fitScore}</span>
                            <span className={`text-[10px] font-bold tracking-widest uppercase ${verdictColorText}`}>
                              {analysis.fitVerdict}
                            </span>
                          </div>
                        </div>
                        
                        <div className={`w-10 h-10 ${verdictColorBg} flex items-center justify-center text-white transform group-hover:translate-x-1 transition-transform`}>
                          <ArrowRight className="w-5 h-5" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
