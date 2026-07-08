import React, { useState, useEffect } from 'react';
import LandingPage from './components/LandingPage';
import WikiViewer from './components/WikiViewer';

// Parse host header to detect true subdomains
function getTrueSubdomain(): string | null {
  try {
    const hostname = window.location.hostname;
    
    // Ignore direct IP addresses or standard base hosts
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return null;
    }
    
    // Ignore Cloud Run default preview routing domain as it doesn't support wildcard subdomains
    if (hostname.endsWith('.run.app')) {
      return null;
    }

    const parts = hostname.split('.');
    
    // Support local subdomain testing, e.g. "hiking.localhost"
    if (hostname.endsWith('.localhost')) {
      return parts[0];
    }

    // Standard subdomain detection (e.g. "hiking.mywiki.com" -> "hiking")
    if (parts.length > 2) {
      return parts[0];
    }
  } catch (error) {
    console.error("Error reading hostname:", error);
  }
  return null;
}

export default function App() {
  const [trueSubdomain, setTrueSubdomain] = useState<string | null>(null);
  const [simulatedSubdomain, setSimulatedSubdomain] = useState<string | null>(null);

  useEffect(() => {
    // 1. Detect if we are on a real subdomain
    const sub = getTrueSubdomain();
    if (sub) {
      setTrueSubdomain(sub);
      return;
    }

    // 2. Fallback: Parse query parameters for sandbox preview simulation (?wiki=gaming)
    const params = new URLSearchParams(window.location.search);
    const queryWiki = params.get('wiki');
    if (queryWiki) {
      setSimulatedSubdomain(queryWiki.trim().toLowerCase());
    }
  }, []);

  // Sync simulated subdomain with URL query params for easy browser navigation
  const handleSelectWiki = (wikiId: string | null) => {
    setSimulatedSubdomain(wikiId);
    const newUrl = new URL(window.location.href);
    if (wikiId) {
      newUrl.searchParams.set('wiki', wikiId);
    } else {
      newUrl.searchParams.delete('wiki');
    }
    window.history.pushState({}, '', newUrl.toString());
  };

  // Determine active wiki to display
  const activeWikiId = trueSubdomain || simulatedSubdomain;

  if (activeWikiId) {
    return (
      <WikiViewer 
        wikiId={activeWikiId} 
        onBackToHub={trueSubdomain ? () => {} : () => handleSelectWiki(null)} 
      />
    );
  }

  return (
    <LandingPage 
      onSelectWiki={(wikiId) => handleSelectWiki(wikiId)} 
    />
  );
}
