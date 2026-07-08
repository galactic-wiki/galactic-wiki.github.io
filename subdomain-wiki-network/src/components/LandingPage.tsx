import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, getDocs, doc, setDoc, getDoc, orderBy } from 'firebase/firestore';
import { Wiki } from '../types';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { 
  Globe, 
  Search, 
  Plus, 
  BookOpen, 
  User as UserIcon, 
  ArrowRight, 
  Sparkles, 
  LogOut, 
  LogIn, 
  Compass, 
  CheckCircle,
  HelpCircle
} from 'lucide-react';
import AuthModal from './AuthModal';

interface LandingPageProps {
  onSelectWiki: (wikiId: string) => void;
}

export default function LandingPage({ onSelectWiki }: LandingPageProps) {
  const [user, setUser] = useState<User | null>(null);
  const [wikis, setWikis] = useState<Wiki[]>([]);
  const [loadingWikis, setLoadingWikis] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Create Wiki Form
  const [newSubdomain, setNewSubdomain] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [creating, setCreating] = useState(false);

  // Auth modals
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    fetchWikis();
  }, []);

  const fetchWikis = async () => {
    setLoadingWikis(true);
    try {
      const q = query(collection(db, 'wikis'), orderBy('createdAt', 'desc'));
      const querySnapshot = await getDocs(q);
      const fetched: Wiki[] = [];
      querySnapshot.forEach((doc) => {
        fetched.push(doc.data() as Wiki);
      });
      setWikis(fetched);
    } catch (error) {
      console.error("Error fetching wikis:", error);
    } finally {
      setLoadingWikis(false);
    }
  };

  const handleCreateWiki = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!user) {
      setAuthMode('signup');
      setIsAuthOpen(true);
      return;
    }

    const cleanSubdomain = newSubdomain.trim().toLowerCase();
    
    // Validate subdomain
    if (!cleanSubdomain) {
      setFormError('Subdomain cannot be empty.');
      return;
    }

    const subdomainRegex = /^[a-z0-9-]+$/;
    if (!subdomainRegex.test(cleanSubdomain)) {
      setFormError('Subdomain can only contain lowercase letters, numbers, and hyphens (no spaces or special chars).');
      return;
    }

    if (cleanSubdomain.length < 3 || cleanSubdomain.length > 20) {
      setFormError('Subdomain must be between 3 and 20 characters.');
      return;
    }

    if (!newTitle.trim()) {
      setFormError('Wiki title cannot be empty.');
      return;
    }

    setCreating(true);

    try {
      // Check if already exists
      const wikiRef = doc(db, 'wikis', cleanSubdomain);
      const wikiSnap = await getDoc(wikiRef);
      if (wikiSnap.exists()) {
        throw new Error(`The subdomain "${cleanSubdomain}" is already taken. Please try another one.`);
      }

      // Create Wiki document
      const wikiData: Wiki = {
        id: cleanSubdomain,
        ownerId: user.uid,
        ownerEmail: user.email || 'anonymous',
        title: newTitle.trim(),
        description: newDescription.trim(),
        createdAt: Date.now()
      };

      await setDoc(wikiRef, wikiData);

      // Create default Home Page
      const homePageRef = doc(db, 'wikis', cleanSubdomain, 'pages', 'home');
      await setDoc(homePageRef, {
        id: 'home',
        wikiId: cleanSubdomain,
        title: 'Home Page',
        content: `# Welcome to ${newTitle.trim()}!\n\nThis is the home page of your newly created wiki. Only you can edit this wiki because you are the owner.\n\n### 📝 Editing and Formatting\nThis wiki supports full **Markdown** syntax. You can edit this page or create new pages using the controls in the sidebar.\n\n### 🛡️ Owner Controls\nSince this wiki is registered under **${cleanSubdomain}**, you can manage it from any browser as long as you are signed in to your account. Guests visiting this wiki will be able to browse all of its pages in read-only mode.\n\n### 💡 Next Steps\n1. Click the **Edit Page** button in the header to replace this text.\n2. Click **Create Page** in the sidebar to add a new page (e.g., \`about\`, \`rules\`, or \`notes\`).\n3. Customize your wiki title and description in the settings menu.`,
        lastEditedBy: user.uid,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      setFormSuccess('Your wiki has been created successfully!');
      setNewSubdomain('');
      setNewTitle('');
      setNewDescription('');
      
      // Refresh list
      fetchWikis();
      
      // Navigate to the new wiki!
      setTimeout(() => {
        onSelectWiki(cleanSubdomain);
      }, 1000);

    } catch (err: any) {
      setFormError(err.message || 'An error occurred while creating your wiki.');
    } finally {
      setCreating(false);
    }
  };

  const filteredWikis = wikis.filter(wiki => {
    const search = searchQuery.toLowerCase();
    return (
      wiki.title.toLowerCase().includes(search) ||
      wiki.id.toLowerCase().includes(search) ||
      wiki.description.toLowerCase().includes(search)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans" id="landing-page-root">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-xl text-white">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <span className="font-semibold text-lg text-slate-900 tracking-tight block">WikiHost</span>
              <span className="text-xs text-indigo-600 font-medium block -mt-1">Subdomain Wiki Engine</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-sm font-medium text-slate-900">{user.displayName || 'Wiki Owner'}</span>
                  <span className="text-xs text-slate-500">{user.email}</span>
                </div>
                <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
                  <UserIcon className="w-5 h-5" />
                </div>
                <button
                  onClick={() => signOut(auth)}
                  className="flex items-center gap-1.5 py-2 px-3.5 border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 text-sm font-medium rounded-xl transition-all cursor-pointer"
                  id="logout-button"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Log Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setAuthMode('signin');
                    setIsAuthOpen(true);
                  }}
                  className="py-2 px-4 text-slate-600 hover:text-slate-900 text-sm font-medium transition-colors cursor-pointer"
                  id="signin-btn"
                >
                  Sign In
                </button>
                <button
                  onClick={() => {
                    setAuthMode('signup');
                    setIsAuthOpen(true);
                  }}
                  className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
                  id="signup-btn"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-16 sm:py-24 bg-linear-to-b from-indigo-50/50 via-white to-slate-50 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                Zero-Config Wiki Hosting
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight leading-none">
                Your Own Wiki. <br />
                <span className="text-indigo-600">Your Own Subdomain.</span>
              </h1>
              <p className="text-lg text-slate-600 max-w-xl">
                Create a high-speed, fully searchable markdown wiki hosted on its own custom subdomain. You retain absolute ownership and editing rights, while the public gets a clean, ultra-fast reader.
              </p>

              {/* Stats / Value Prop */}
              <div className="grid grid-cols-3 gap-6 pt-4 max-w-lg">
                <div className="space-y-1 border-l-2 border-indigo-200 pl-4">
                  <span className="block text-2xl font-bold text-slate-900">100%</span>
                  <span className="block text-xs text-slate-500 font-medium">Owner Controlled</span>
                </div>
                <div className="space-y-1 border-l-2 border-indigo-200 pl-4">
                  <span className="block text-2xl font-bold text-slate-900">Instant</span>
                  <span className="block text-xs text-slate-500 font-medium">Subdomain Launch</span>
                </div>
                <div className="space-y-1 border-l-2 border-indigo-200 pl-4">
                  <span className="block text-2xl font-bold text-slate-900">MD</span>
                  <span className="block text-xs text-slate-500 font-medium">Rich Markdown</span>
                </div>
              </div>
            </div>

            {/* Right Form */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-8 relative">
                <h3 className="text-xl font-bold text-slate-900 mb-2">Create a Wiki</h3>
                <p className="text-xs text-slate-500 mb-6">Choose an available subdomain slug and get online in seconds.</p>
                
                <form onSubmit={handleCreateWiki} className="space-y-4" id="create-wiki-form">
                  {formError && (
                    <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl" id="create-error">
                      {formError}
                    </div>
                  )}

                  {formSuccess && (
                    <div className="p-3 text-sm text-green-600 bg-green-50 border border-green-200 rounded-xl" id="create-success">
                      {formSuccess}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1" htmlFor="subdomain">
                      Subdomain Name
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="subdomain"
                        type="text"
                        required
                        value={newSubdomain}
                        onChange={(e) => setNewSubdomain(e.target.value)}
                        placeholder="my-cool-project"
                        className="w-full pl-4 pr-32 py-3 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-900 outline-hidden transition-all placeholder:text-slate-400 font-mono text-sm"
                      />
                      <div className="absolute right-3 text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-1 rounded-md pointer-events-none">
                        .wiki.com
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1" htmlFor="title">
                      Wiki Title
                    </label>
                    <input
                      id="title"
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="The Galactic Archives"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-900 outline-hidden transition-all placeholder:text-slate-400 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1" htmlFor="description">
                      Short Description
                    </label>
                    <textarea
                      id="description"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="A comprehensive database of science fiction writing and space exploration notes."
                      rows={2}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-900 outline-hidden transition-all placeholder:text-slate-400 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={creating}
                    id="create-submit-btn"
                    className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {creating ? (
                      <>
                        <span className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin"></span>
                        Provisioning...
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        Create Wiki Subdomain
                      </>
                    )}
                  </button>

                  {!user && (
                    <p className="text-center text-[11px] text-slate-400 mt-2">
                      💡 Creating a wiki will guide you through account registration.
                    </p>
                  )}
                </form>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Directory Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Compass className="w-6 h-6 text-indigo-600" />
              Explore Public Wikis
            </h2>
            <p className="text-sm text-slate-500 mt-1">Browse and search user-created subdomains across the global network.</p>
          </div>

          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search wiki name or subdomain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-900 outline-hidden text-sm transition-all shadow-xs"
              id="wiki-search-input"
            />
          </div>
        </div>

        {loadingWikis ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <span className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></span>
            <span className="text-slate-500 text-sm font-medium">Scanning directory...</span>
          </div>
        ) : filteredWikis.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center max-w-md mx-auto shadow-xs">
            <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-6 h-6" />
            </div>
            <h4 className="text-base font-semibold text-slate-900 mb-1">No Wikis Found</h4>
            <p className="text-sm text-slate-500">
              {searchQuery ? "No matching wiki subdomains fit your query." : "No wikis have been created yet. Be the first to launch one!"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="wiki-cards-grid">
            {filteredWikis.map((wiki) => (
              <div 
                key={wiki.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-6 flex flex-col justify-between transition-all hover:shadow-md cursor-pointer group"
                onClick={() => onSelectWiki(wiki.id)}
                id={`wiki-card-${wiki.id}`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-mono font-semibold bg-indigo-50 border border-indigo-100 text-indigo-700 px-2.5 py-1 rounded-md">
                      {wiki.id}.wiki.com
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(wiki.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1 mb-2">
                    {wiki.title}
                  </h3>

                  <p className="text-sm text-slate-600 line-clamp-2 mb-4 h-10">
                    {wiki.description || "No description provided."}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="w-5 h-5 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 font-bold shrink-0">
                      {wiki.ownerEmail.charAt(0).toUpperCase()}
                    </div>
                    <span className="truncate max-w-[130px]">{wiki.ownerEmail}</span>
                  </div>

                  <span className="text-indigo-600 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    Enter Wiki
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Feature grid */}
        <section className="mt-20 pt-12 border-t border-slate-200">
          <h3 className="text-xl font-bold text-slate-900 mb-8 text-center">Subdomain Security & Architecture</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl text-indigo-600 flex items-center justify-center">
                <CheckCircle className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Isolated Editing</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                We enforce strict database-level Firebase Security rules. Only the designated registered owner of a wiki can add, delete, or edit pages.
              </p>
            </div>

            <div className="space-y-3">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl text-indigo-600 flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Virtual Subdomain Routing</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Supports real host resolution based on window headers, backed by complete query simulation for sandboxed iframe environments.
              </p>
            </div>

            <div className="space-y-3">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl text-indigo-600 flex items-center justify-center">
                <HelpCircle className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Markdown First</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pages are stored in structural Firestore schemas and rendered beautifully on-the-fly using secure react-markdown components.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 WikiHost Network. All rights reserved.</p>
          <div className="flex gap-6">
            <span className="hover:text-indigo-600 transition-colors">Privacy Policy</span>
            <span className="hover:text-indigo-600 transition-colors">Terms of Service</span>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authMode}
      />
    </div>
  );
}
