import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import './App.css';

// --- PRO LOGIN SCREEN: Google Auth ---
function LoginScreen({ onLogin }) {
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleGoogleLogin = () => {
    setIsLoggingIn(true);
    // 1. Ask Chrome for a secure Google Token
    chrome.identity.getAuthToken({ interactive: true }, function (token) {
      if (chrome.runtime.lastError || !token) {
        console.error("Auth Error:", chrome.runtime.lastError);
        setIsLoggingIn(false);
        alert("Make sure you added your Client ID to manifest.json!");
        return;
      }

      // 2. Use the token to fetch the user's real Google Profile
      fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(response => response.json())
        .then(userData => {
          onLogin(userData, token);
        })
        .catch(error => {
          console.error("Fetch Error:", error);
          setIsLoggingIn(false);
        });
    });
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>LeetNote Hub</h2>
        <p>Secure your workspace</p>
        <button
          onClick={handleGoogleLogin}
          disabled={isLoggingIn}
          className="loginbtn"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" style={{ width: '16px' }} />
          {isLoggingIn ? "Authenticating..." : "Sign in with Google"}
        </button>
      </div>
    </div>
  );
}

// --- MAIN APP COMPONENT ---
function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState(null);

  // --- CORE STATE ---
  // `tasks` holds all your notes. Each note is an object with id, text, tags, context, etc.
  const [tasks, setTasks] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [folders, setFolders] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState('#00b8a3');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterImportant, setFilterImportant] = useState(false);
  const [activeTag, setActiveTag] = useState(null);
  const dragItem = useRef();
  const dragOverItem = useRef();
  const inputRef = useRef(null);

  // Add this inside your useEffect that loads data
  useEffect(() => {
    // Check if we are running inside the Chrome Extension environment
    if (typeof chrome !== 'undefined' && chrome.storage) {
      // Fetch stored data from Chrome's local database
      chrome.storage.local.get(['tasks', 'folders', 'userProfile'], (result) => {
        if (result.tasks) setTasks(result.tasks);

        // --- Initialize Default Folders ---
        // If the user has no folders, provide some defaults for convenience
        let currentFolders = result.folders || [];
        const defaultFolders = [
          { id: 'folder_easy', name: 'Easy', color: '#00b8a3' },
          { id: 'folder_medium', name: 'Medium', color: '#ffc01e' },
          { id: 'folder_hard', name: 'Hard', color: '#ff375f' }
        ];

        // Only add them if they don't already exist
        defaultFolders.forEach(def => {
          if (!currentFolders.find(f => f.id === def.id)) {
            currentFolders.push(def);
          }
        });

        setFolders(currentFolders);
        if (result.userProfile) setUser(result.userProfile);
        setIsCheckingAuth(false);
      });
    } else {
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    const handleMessage = (request) => {
      if (request.action === "executeAddTask") {
        console.log("Message received! Data:", request); // Check the console for this!
        addTask(request.text, request.difficulty);
      }
    };
    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, [tasks, folders]); // Added folders here to ensure it has access to the latest folder list

  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage && !isCheckingAuth) {
      chrome.storage.local.set({ tasks: tasks, folders: folders });
    }
  }, [tasks, folders, isCheckingAuth]);

  // --- PRO AUTH HANDLERS ---
  const handleLogin = (userData, token) => {
    const profile = {
      name: userData.given_name || userData.name,
      picture: userData.picture,
      token: token
    };
    setUser(profile);
    chrome.storage.local.set({ userProfile: profile });
  };

  const handleLogout = () => {
    if (user && user.token && typeof chrome !== 'undefined') {
      // Tell Chrome to invalidate the token for security
      chrome.identity.removeCachedAuthToken({ token: user.token }, function () {
        setUser(null);
        chrome.storage.local.remove('userProfile');
      });
    } else {
      setUser(null);
    }
  };

  // --- Folder Logic ---
  const addFolder = () => {
    if (newFolderName.trim() !== '') {
      setFolders([...folders, { id: 'folder_' + Date.now(), name: newFolderName, color: newFolderColor }]);
      setNewFolderName('');
    }
  };

  const deleteFolder = (folderId) => {
    if (window.confirm("Are you sure you want to delete this folder? Notes will be kept in 'All Notes'.")) {
      setFolders(folders.filter(f => f.id !== folderId));
      setTasks(tasks.map(t => t.folderId === folderId ? { ...t, folderId: null } : t));
      if (activeFolder === folderId) setActiveFolder(null);
    }
  };

  // --- Note Logic ---
  const applyFormatting = (prefix, suffix = '') => {
    if (!inputRef.current) return;

    const input = inputRef.current;
    const start = input.selectionStart;
    const end = input.selectionEnd;

    const before = inputValue.substring(0, start);
    const selected = inputValue.substring(start, end);
    const after = inputValue.substring(end);

    const newText = before + prefix + selected + suffix + after;
    setInputValue(newText);

    // Use a timeout to ensure focus and cursor position after state update
    setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
  };

  const addTask = async (manualText, manualDifficulty = null, manualContext = null) => {
    const textToSave = manualText || inputValue;
    if (textToSave.trim() !== '') {

      let contextToSave = manualContext;

      // If added manually from popup, grab the current tab's info automatically!
      if (!contextToSave && typeof chrome !== 'undefined' && chrome.tabs) {
        try {
          const [tab] = await new Promise((resolve) => {
            chrome.tabs.query({ active: true, currentWindow: true }, resolve);
          });
          if (tab && tab.url && tab.title) {
            contextToSave = { url: tab.url, title: tab.title };
          }
        } catch (e) {
          console.error("Failed to get tab info:", e);
        }
      }

      chrome.storage.local.get(['folders'], (result) => {
        const storedFolders = result.folders || folders;
        let assignedFolderId = activeFolder;

        if (manualDifficulty) {
          const matchingFolder = storedFolders.find(f => f.name.toLowerCase() === manualDifficulty.toLowerCase());
          if (matchingFolder) assignedFolderId = matchingFolder.id;
        }

        // TAG EXTRACTION: Use a Regular Expression to find all words starting with '#'
        const extractedTags = textToSave.match(/#[a-zA-Z0-9_]+/g) || [];

        // Build the final note object
        const newTask = {
          id: Date.now(),
          text: textToSave,
          tags: extractedTags, // Automatically saves the extracted tags
          context: contextToSave,
          folderId: assignedFolderId
        };

        setTasks(prev => [...prev, newTask]);
        if (!manualText) setInputValue('');
      });
    }
  };

  const toggleImportant = (id) => {
    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex === -1) return;
    const newTasks = [...tasks];
    const task = newTasks[taskIndex];
    task.isImportant = !task.isImportant;
    newTasks.splice(taskIndex, 1);
    task.isImportant ? newTasks.unshift(task) : newTasks.push(task);
    setTasks(newTasks);
  };

  const deleteTask = (id) => setTasks(tasks.filter(task => task.id !== id));
  const startEditing = (task) => { setEditingId(task.id); setEditText(task.text); };
  const saveEdit = (id) => {
    const extractedTags = editText.match(/#[a-zA-Z0-9_]+/g) || [];
    setTasks(tasks.map(task => task.id === id ? { ...task, text: editText, tags: extractedTags } : task));
    setEditingId(null);
  };
  const moveTaskToFolder = (taskId, newFolderId) => setTasks(tasks.map(task => task.id === taskId ? { ...task, folderId: newFolderId === "none" ? null : newFolderId } : task));

  // --- Drag and Drop ---
  const dragStart = (e, position) => { dragItem.current = position; };
  const dragEnter = (e, position) => { dragOverItem.current = position; };
  const drop = () => {
    const copyListItems = [...tasks];
    const dragItemContent = copyListItems[dragItem.current];
    copyListItems.splice(dragItem.current, 1);
    copyListItems.splice(dragOverItem.current, 0, dragItemContent);
    dragItem.current = null;
    dragOverItem.current = null;
    setTasks(copyListItems);
  };

  // --- DYNAMIC DATA ---
  // Creates an array of all unique tags used across all notes (flatMap combines arrays, Set removes duplicates)
  const allTags = Array.from(new Set(tasks.flatMap(t => t.tags || [])));

  // This is what actually renders on screen. It filters the master `tasks` array based on user selections.
  const displayedTasks = tasks.filter(task => {
    if (activeFolder !== null && task.folderId !== activeFolder) return false; // Filter by folder
    if (activeTag !== null && !(task.tags || []).includes(activeTag)) return false; // Filter by active tag
    if (filterImportant && !task.isImportant) return false; // Filter by star/important

    // Filter by search query text
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      const textMatch = task.text.toLowerCase().includes(query);
      const contextMatch = task.context && task.context.title && task.context.title.toLowerCase().includes(query);
      if (!textMatch && !contextMatch) return false;
    }
    return true;
  });

  // --- RENDER LOGIC ---
  if (isCheckingAuth) return <div className="app-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>Loading...</div>;
  if (!user) return <LoginScreen onLogin={handleLogin} />;

  return (
    <div className="app-container">
      <div className="header-container">
        <h2>LeetNote</h2>

        {/* NEW: Awesome Google Profile Header */}
        <div className="user-controls" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <img src={user.picture} alt="Profile" style={{ width: '28px', height: '28px', borderRadius: '50%' }} />
          <span style={{ fontSize: '0.9rem', color: '#555', fontWeight: '600' }}>{user.name}</span>
          <button onClick={handleLogout} className="logout-btn" style={{ marginLeft: '5px' }}>Logout</button>
        </div>

      </div>

      <div className="search-bar-container">
        <input
          type="text"
          placeholder="Search notes..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />
        <button
          onClick={() => setFilterImportant(!filterImportant)}
          className={`filter-btn ${filterImportant ? 'active' : ''}`}
        >
          {filterImportant ? '⭐ Starred' : '☆ Starred'}
        </button>
      </div>

      {allTags.length > 0 && (
        <div className="tags-bar">
          <button
            className={`tag-pill ${activeTag === null ? 'active' : ''}`}
            onClick={() => setActiveTag(null)}
          >
            All Tags
          </button>
          {allTags.map(tag => (
            <button
              key={tag}
              className={`tag-pill ${activeTag === tag ? 'active' : ''}`}
              onClick={() => setActiveTag(tag === activeTag ? null : tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      <div className="folders-bar">
        <div className="folder-pills">
          <button className={`folder-pill ${activeFolder === null ? 'active' : ''}`} onClick={() => setActiveFolder(null)}>All Notes</button>
          {folders.map(folder => (
            <div key={folder.id} className="folder-pill-container">
              <button className={`folder-pill ${activeFolder === folder.id ? 'active' : ''}`} style={{ borderBottom: activeFolder === folder.id ? `3px solid ${folder.color}` : `3px solid transparent`, backgroundColor: activeFolder === folder.id ? `${folder.color}15` : 'transparent' }} onClick={() => setActiveFolder(folder.id)}>📁 {folder.name}</button>
              {activeFolder === folder.id && (
                <div className="folder-actions-group">
                  <button className="folder-action-btn close" onClick={() => setActiveFolder(null)} title="Close Folder">✖</button>
                  {!['folder_easy', 'folder_medium', 'folder_hard'].includes(folder.id) && (
                    <button className="folder-action-btn delete" onClick={() => deleteFolder(folder.id)} title="Delete Folder">🗑️</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="create-folder-container">
          <input type="color" value={newFolderColor} onChange={(e) => setNewFolderColor(e.target.value)} className="folder-color-picker" title="Choose folder color" />
          <input type="text" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="New folder..." className="folder-input" onKeyDown={(e) => e.key === 'Enter' && addFolder()} />
          <button onClick={addFolder} className="folder-add-btn">+</button>
        </div>
      </div>

      <div className="input-group">
        <div className="markdown-toolbar">
          <button className="format-btn" onClick={() => applyFormatting('**', '**')} title="Bold"><b>B</b></button>
          <button className="format-btn" onClick={() => applyFormatting('*', '*')} title="Italic"><i>I</i></button>
          <button className="format-btn" onClick={() => applyFormatting('`', '`')} title="Code Inline">&lt;/&gt;</button>
          <button className="format-btn" onClick={() => applyFormatting('\n```\n', '\n```\n')} title="Code Block">📝</button>
          <button className="format-btn" onClick={() => applyFormatting('- ')} title="Bullet List">•</button>
        </div>
        <div className="textarea-container">
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={activeFolder ? `Add note to folder... (Markdown supported)` : `Add a note... (Markdown supported)`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                // Let the default behavior happen (new line) for textarea
                // If you wanted to submit on Enter, you'd preventDefault and call addTask()
              }
            }}
            rows="3"
            className="note-textarea"
          />
          <button onClick={() => addTask()} className="add-task-btn">Add</button>
        </div>
      </div>

      <ul className="task-list">
        {displayedTasks.map((task, index) => (
          <li key={task.id} className={`task-item ${task.isImportant ? 'item-important' : ''}`} draggable onDragStart={(e) => dragStart(e, index)} onDragEnter={(e) => dragEnter(e, index)} onDragEnd={drop} onDragOver={(e) => e.preventDefault()} style={task.folderId ? { borderLeft: `4px solid ${folders.find(f => f.id === task.folderId)?.color || '#ccc'}` } : {}}>
            <div className="task-content-top" style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <div className="task-actions">
                <button className={`star-btn ${task.isImportant ? 'star-active' : ''}`} onClick={() => toggleImportant(task.id)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg></button>
                <span className="drag-handle">⋮⋮</span>
              </div>
              <div className="markdown-body" onDoubleClick={() => startEditing(task)} style={{ flexGrow: 1, padding: '0 10px' }}>
                {editingId === task.id ? (<div style={{ display: 'flex' }}><input className="edit-input" type="text" value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveEdit(task.id)} autoFocus /><button className="save-edit-btn" onClick={() => saveEdit(task.id)}>Save</button></div>) : (
                  <ReactMarkdown
                    components={{
                      pre: ({ children }) => <>{children}</>,
                      code(props) {
                        const { children, className, node, ...rest } = props;
                        const match = /language-(\w+)/.exec(className || '');
                        const isBlock = match || String(children).includes('\n');

                        if (isBlock) {
                          return (
                            <SyntaxHighlighter
                              {...rest}
                              PreTag="div"
                              children={String(children).replace(/\n$/, '')}
                              language={match ? match[1] : 'text'}
                              style={vscDarkPlus}
                              customStyle={{ margin: '10px 0', borderRadius: '8px', fontSize: '0.9rem', maxHeight: '300px', overflowY: 'auto' }}
                            />
                          );
                        }

                        return (
                          <code {...rest} className={className}>
                            {children}
                          </code>
                        );
                      }
                    }}
                  >
                    {task.text}
                  </ReactMarkdown>
                )}
              </div>
              <div className="task-actions-right" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', justifyContent: 'flex-end', paddingTop: '2px' }}>
                {task.context && task.context.url && (
                  <a href={task.context.url} target="_blank" rel="noreferrer" title="Open Link" style={{ textDecoration: 'none', fontSize: '1rem', opacity: 0.7, transition: 'opacity 0.2s' }} onMouseOver={e => e.target.style.opacity = 1} onMouseOut={e => e.target.style.opacity = 0.7}>🔗</a>
                )}
                <button className="edit-btn" onClick={() => startEditing(task)} title="Edit Note">✏️</button>
                <button className="delete-btn" onClick={() => deleteTask(task.id)} title="Delete Note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg></button>
              </div>
            </div>
            <div className="task-content-bottom">
              <div style={{ flex: 1 }}></div>
              <div className="task-badges">
                {(task.tags || []).map(tag => (
                  <span key={tag} className="tag-badge" onClick={() => setActiveTag(tag)} title={`Filter by ${tag}`}>{tag}</span>
                ))}
                <select className="folder-badge-select" value={task.folderId || "none"} onChange={(e) => moveTaskToFolder(task.id, e.target.value)} title="Move to folder"><option value="none">📁 No Folder</option>{folders.map(f => (<option key={f.id} value={f.id}>{f.name}</option>))}</select>
                {task.context && task.context.difficulty && task.context.difficulty !== 'Not specified' && (<span className={`difficulty-badge difficulty-${task.context.difficulty.toLowerCase()}`}>{task.context.difficulty}</span>)}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;