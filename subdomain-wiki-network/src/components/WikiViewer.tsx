import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { db, auth } from '../lib/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query, 
  onSnapshot, 
  updateDoc 
} from 'firebase/firestore';
import { Wiki, Page } from '../types';
import { 
  ArrowLeft, 
  Globe, 
  BookOpen, 
  Search, 
  Plus, 
  Edit3, 
  Trash2, 
  Save, 
  X, 
  Settings, 
  User as UserIcon, 
  LogIn, 
  LogOut,
  FileText,
  AlertCircle,
  Eye,
  Settings2,
  ChevronRight
} from 'lucide-react';
import AuthModal from './AuthModal';

interface WikiViewerProps {
  wikiId: string;
  onBackToHub: () => void;
}

export default function WikiViewer({ wikiId, onBackToHub }: WikiViewerProps) {
  const [user, setUser] = useState<User | null>(null);
  const [wiki, setWiki] = useState<Wiki | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePageId, setActivePageId] = useState<string>('home');
  const [activePage, setActivePage] = useState<Page | null>(null);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Editing state
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');

  // Creating page state
  const [isCreatingPage, setIsCreatingPage] = useState(false);
  const [newPageSlug, setNewPageSlug] = useState('');
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageError, setNewPageError] = useState('');

  // Editing wiki settings state
  const [isEditingSettings, setIsEditingSettings] = useState(false);
  const [settingsTitle, setSettingsTitle] = useState('');
  const [settingsDesc, setSettingsDesc] = useState('');
  const [settingsError, setSettingsError] = useState('');

  // Auth modals
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  // Load auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return unsubscribe;
  }, []);

  // Listen to Wiki and Pages
  useEffect(() => {
    setLoading(true);

    // 1. Subscribe to Wiki doc
    const wikiRef = doc(db, 'wikis', wikiId);
    const unsubWiki = onSnapshot(wikiRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Wiki;
        setWiki(data);
        setSettingsTitle(data.title);
        setSettingsDesc(data.description || '');
      } else {
        setWiki(null);
      }
    });

    // 2. Subscribe to Pages subcollection
    const pagesQuery = query(collection(db, 'wikis', wikiId, 'pages'));
    const unsubPages = onSnapshot(pagesQuery, (snap) => {
      const fetched: Page[] = [];
      snap.forEach((doc) => {
        fetched.push(doc.data() as Page);
      });
      // Sort alphabetically, with 'home' page always first
      fetched.sort((a, b) => {
        if (a.id === 'home') return -1;
        if (b.id === 'home') return 1;
        return a.title.localeCompare(b.title);
      });
      setPages(fetched);
      setLoading(false);
    }, (error) => {
      console.error("Error listening to pages:", error);
      setLoading(false);
    });

    return () => {
      unsubWiki();
      unsubPages();
    };
  }, [wikiId]);

  // Set active page whenever pages list or activePageId changes
  useEffect(() => {
    const page = pages.find(p => p.id === activePageId) || pages.find(p => p.id === 'home');
    if (page) {
      setActivePage(page);
      if (!isEditing) {
        setEditTitle(page.title);
        setEditContent(page.content);
      }
    } else {
      setActivePage(null);
    }
  }, [pages, activePageId, isEditing]);

  const isOwner = user && wiki && wiki.ownerId === user.uid;

  // Handle Edit Switch
  const startEditing = () => {
    if (!activePage) return;
    setEditTitle(activePage.title);
    setEditContent(activePage.content);
    setEditorMode('write');
    setIsEditing(true);
  };

  const handleSavePage = async () => {
    if (!wiki || !activePage) return;
    try {
      const pageRef = doc(db, 'wikis', wikiId, 'pages', activePage.id);
      await updateDoc(pageRef, {
        title: editTitle.trim() || activePage.title,
        content: editContent,
        updatedAt: Date.now(),
        lastEditedBy: user?.uid || 'anonymous'
      });
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving page:", error);
      alert("Failed to save changes. Make sure you are the wiki owner!");
    }
  };

  const handleDeletePage = async (pageId: string) => {
    if (pageId === 'home') {
      alert("The home page of the wiki cannot be deleted!");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this page? This action cannot be undone.")) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'wikis', wikiId, 'pages', pageId));
      setActivePageId('home');
    } catch (error) {
      console.error("Error deleting page:", error);
      alert("Failed to delete page. Only the wiki owner can delete pages!");
    }
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewPageError('');

    const cleanSlug = newPageSlug.trim().toLowerCase();
    if (!cleanSlug) {
      setNewPageError('Page URL slug is required.');
      return;
    }

    const slugRegex = /^[a-z0-9-]+$/;
    if (!slugRegex.test(cleanSlug)) {
      setNewPageError('Slug can only contain lowercase letters, numbers, and hyphens.');
      return;
    }

    if (pages.some(p => p.id === cleanSlug)) {
      setNewPageError(`A page with slug "${cleanSlug}" already exists.`);
      return;
    }

    if (!newPageTitle.trim()) {
      setNewPageError('Page title is required.');
      return;
    }

    try {
      const pageRef = doc(db, 'wikis', wikiId, 'pages', cleanSlug);
      const newPage: Page = {
        id: cleanSlug,
        wikiId: wikiId,
        title: newPageTitle.trim(),
        content: `# ${newPageTitle.trim()}\n\nWrite your content here using Markdown!`,
        lastEditedBy: user?.uid || 'anonymous',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      await setDoc(pageRef, newPage);
      
      // Select new page
      setActivePageId(cleanSlug);
      setIsCreatingPage(false);
      setNewPageSlug('');
      setNewPageTitle('');
    } catch (error: any) {
      setNewPageError(error.message || 'Failed to create page.');
    }
  };

  const handleSaveWikiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');

    if (!settingsTitle.trim()) {
      setSettingsError('Wiki title is required.');
      return;
    }

    try {
      const wikiRef = doc(db, 'wikis', wikiId);
      await updateDoc(wikiRef, {
        title: settingsTitle.trim(),
        description: settingsDesc.trim()
      });
      setIsEditingSettings(false);
    } catch (error: any) {
      setSettingsError(error.message || 'Failed to save settings.');
    }
  };

  const filteredPages = pages.filter(page => {
    const q = searchQuery.toLowerCase();
    return (
      page.title.toLowerCase().includes(q) ||
      page.id.toLowerCase().includes(q) ||
      page.content.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <span className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></span>
        <span className="text-slate-500 text-sm font-medium">Resolving subdomain...</span>
      </div>
    );
  }

  if (!wiki) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">Wiki Not Found</h2>
            <p className="text-sm text-slate-500">
              The wiki subdomain <strong className="font-mono text-indigo-600">{wikiId}.wiki.com</strong> has not been registered yet.
            </p>
          </div>
          <button
            onClick={onBackToHub}
            className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Go to Main Hub
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col" id="wiki-root">
      {/* Top Warning Banner if Read-Only */}
      {!isOwner && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-800 px-4 py-2 text-xs font-medium flex items-center justify-between gap-4">
          <span className="flex items-center gap-2">
            <Globe className="w-4 h-4 shrink-0 text-amber-600" />
            Read-Only Mode: You are browsing this wiki publicly. Only the registered owner (<strong className="underline">{wiki.ownerEmail}</strong>) can edit.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {!user ? (
              <button 
                onClick={() => { setAuthMode('signin'); setIsAuthOpen(true); }}
                className="text-amber-900 hover:underline font-bold"
              >
                Sign In
              </button>
            ) : (
              <span className="text-amber-600 font-normal">Signed in as {user.email}</span>
            )}
          </div>
        </div>
      )}

      {/* Subdomain Active indicator */}
      <div className="bg-indigo-900 text-indigo-100 px-4 py-1.5 text-xs font-mono font-medium flex items-center justify-between">
        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          ACTIVE HOSTNAME: {wiki.id}.wiki.com
        </span>
        <span className="hidden sm:inline opacity-75">Secure Attribute-Based Database Lockdown Enabled</span>
      </div>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackToHub}
              className="p-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 transition-colors shrink-0 cursor-pointer"
              title="Return to Directory Hub"
              id="back-to-hub-btn"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-lg text-slate-900 truncate leading-tight">
                {wiki.title}
              </h1>
              <p className="text-xs text-slate-500 truncate -mt-0.5 max-w-md hidden sm:block">
                {wiki.description || "Subdomain Wiki Instance"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isOwner && (
              <>
                <button
                  onClick={() => setIsEditingSettings(true)}
                  className="p-2 border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 rounded-xl transition-all cursor-pointer"
                  title="Wiki Settings"
                  id="wiki-settings-btn"
                >
                  <Settings className="w-4 h-4" />
                </button>
                
                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSavePage}
                      className="py-2 px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      id="save-page-btn"
                    >
                      <Save className="w-4 h-4" />
                      Save
                    </button>
                    <button
                      onClick={() => setIsEditing(false)}
                      className="p-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
                      title="Cancel Edit"
                      id="cancel-edit-btn"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={startEditing}
                    disabled={!activePage}
                    className="py-2 px-3.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    id="edit-page-btn"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit Page
                  </button>
                )}
              </>
            )}

            {!user ? (
              <button
                onClick={() => {
                  setAuthMode('signin');
                  setIsAuthOpen(true);
                }}
                className="py-2 px-3 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
                id="viewer-signin-btn"
              >
                Sign In
              </button>
            ) : (
              <button
                onClick={() => signOut(auth)}
                className="p-2 border border-slate-200 text-slate-500 hover:text-red-600 rounded-xl transition-all cursor-pointer"
                title={`Sign Out (${user.email})`}
                id="viewer-logout-btn"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-8">
        
        {/* Sidebar */}
        <aside className="w-full md:w-64 shrink-0 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4">
            
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Pages List</span>
              {isOwner && (
                <button
                  onClick={() => setIsCreatingPage(true)}
                  className="p-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                  title="Create New Page"
                  id="create-page-btn-sidebar"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sidebar Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Find page..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 outline-hidden focus:border-indigo-400 focus:bg-white transition-all"
                id="page-search-input"
              />
            </div>

            {/* Pages Navigation */}
            <nav className="space-y-1 max-h-[350px] overflow-y-auto pr-1" id="pages-navigation">
              {filteredPages.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">No pages found.</div>
              ) : (
                filteredPages.map((page) => {
                  const isActive = page.id === activePageId;
                  return (
                    <div 
                      key={page.id}
                      className="group flex items-center justify-between gap-1 w-full"
                    >
                      <button
                        onClick={() => {
                          if (isEditing) {
                            if (!window.confirm("You have unsaved changes. Discard and switch page?")) return;
                            setIsEditing(false);
                          }
                          setActivePageId(page.id);
                        }}
                        className={`flex-1 text-left px-3 py-2 rounded-xl text-xs font-medium transition-all truncate flex items-center gap-2 cursor-pointer ${
                          isActive 
                            ? 'bg-indigo-600 text-white shadow-xs' 
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                        id={`page-nav-${page.id}`}
                      >
                        <FileText className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-indigo-100' : 'text-slate-400'}`} />
                        <span className="truncate">{page.title}</span>
                      </button>

                      {isOwner && page.id !== 'home' && (
                        <button
                          onClick={() => handleDeletePage(page.id)}
                          className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all shrink-0 cursor-pointer"
                          title="Delete Page"
                          id={`delete-page-${page.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </nav>
          </div>

          {/* Info Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs text-xs space-y-3">
            <div className="flex items-center gap-1.5 text-slate-900 font-semibold">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              Wiki Information
            </div>
            <div className="space-y-2 text-slate-500">
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Owner</span>
                <span className="truncate block font-medium text-slate-700">{wiki.ownerEmail}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Created At</span>
                <span className="block font-medium text-slate-700">{new Date(wiki.createdAt).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Total Pages</span>
                <span className="block font-medium text-slate-700">{pages.length}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Content Board */}
        <main className="flex-1 min-w-0">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs min-h-[500px] flex flex-col">
            
            {isEditing ? (
              /* ACTIVE EDITING INTERFACE */
              <div className="space-y-4 flex-1 flex flex-col" id="wiki-editor-pane">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex-1">
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1" htmlFor="editPageTitle">
                      Page Title
                    </label>
                    <input
                      id="editPageTitle"
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Page Title"
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-lg font-bold text-slate-900 outline-hidden focus:bg-white focus:border-indigo-500 transition-all"
                    />
                  </div>

                  <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditorMode('write')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                        editorMode === 'write' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-950'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Write (Markdown)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('preview')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                        editorMode === 'preview' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-950'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Live Preview
                    </button>
                  </div>
                </div>

                {editorMode === 'write' ? (
                  <div className="flex-1 flex flex-col gap-2 min-h-[350px]">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Write your beautiful page using Markdown here..."
                      className="flex-1 w-full p-4 bg-slate-50 text-slate-900 border border-slate-200 rounded-2xl outline-hidden focus:bg-white focus:border-indigo-500 font-mono text-sm leading-relaxed resize-y min-h-[350px]"
                      id="page-content-textarea"
                    />
                    <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl text-[11px] text-slate-600 flex items-center gap-2">
                      <span className="font-bold">Formatting Tip:</span>
                      <span>Use `#` for Title, `##` for Header, `**bold**` for emphasis, and `- item` for bullet points.</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 p-4 border border-slate-100 rounded-2xl bg-white overflow-y-auto prose prose-slate max-w-none min-h-[350px]" id="markdown-edit-preview">
                    {editContent ? (
                      <ReactMarkdown>{editContent}</ReactMarkdown>
                    ) : (
                      <span className="text-slate-400 italic text-sm">Nothing to preview.</span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* ACTIVE VIEWING INTERFACE */
              <article className="flex-1 flex flex-col" id="wiki-viewer-pane">
                {activePage ? (
                  <>
                    <div className="pb-6 border-b border-slate-100 mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" id="active-page-title">
                          {activePage.title}
                        </h2>
                        <div className="flex items-center gap-2 mt-2 text-xs text-slate-400">
                          <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-mono">
                            /{activePage.id}
                          </span>
                          <span>•</span>
                          <span>Last updated {new Date(activePage.updatedAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="prose prose-slate max-w-none text-slate-700 leading-relaxed break-words" id="markdown-body">
                      {activePage.content ? (
                        <ReactMarkdown>{activePage.content}</ReactMarkdown>
                      ) : (
                        <p className="italic text-slate-400">This page has no content yet.</p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                    <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mb-3">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-slate-900">Select a Page</h3>
                    <p className="text-sm text-slate-500 max-w-xs mt-1">Choose a file from the sidebar to start reading or editing.</p>
                  </div>
                )}
              </article>
            )}

          </div>
        </main>
      </div>

      {/* CREATE PAGE MODAL */}
      {isCreatingPage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-gray-900">Create New Page</h2>
              </div>
              <button 
                onClick={() => setIsCreatingPage(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePage} className="p-6 space-y-4" id="new-page-form">
              {newPageError && (
                <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg">
                  {newPageError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="pageTitle">
                  Page Title
                </label>
                <input
                  id="pageTitle"
                  type="text"
                  required
                  value={newPageTitle}
                  onChange={(e) => {
                    setNewPageTitle(e.target.value);
                    // Auto-slugify
                    if (!newPageSlug) {
                      setNewPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
                    }
                  }}
                  placeholder="e.g. Getting Started"
                  className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-gray-900 outline-hidden"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="pageSlug">
                  URL Slug (lowercase & hyphens only)
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-xs font-mono text-slate-400">/</span>
                  <input
                    id="pageSlug"
                    type="text"
                    required
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value.toLowerCase())}
                    placeholder="getting-started"
                    className="w-full pl-6 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-gray-900 outline-hidden font-mono text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
                id="submit-create-page"
              >
                Create Page
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EDIT WIKI SETTINGS MODAL */}
      {isEditingSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
              <div className="flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-gray-900">Wiki Settings</h2>
              </div>
              <button 
                onClick={() => setIsEditingSettings(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWikiSettings} className="p-6 space-y-4" id="settings-form">
              {settingsError && (
                <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg">
                  {settingsError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="settingsTitle">
                  Wiki Title
                </label>
                <input
                  id="settingsTitle"
                  type="text"
                  required
                  value={settingsTitle}
                  onChange={(e) => setSettingsTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-gray-900 outline-hidden"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="settingsDesc">
                  Description
                </label>
                <textarea
                  id="settingsDesc"
                  value={settingsDesc}
                  onChange={(e) => setSettingsDesc(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-gray-900 outline-hidden"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
                id="submit-wiki-settings"
              >
                Save Settings
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authMode}
      />
    </div>
  );
}
