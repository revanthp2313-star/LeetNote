import React, { useState, useEffect } from 'react';

export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [scrapedData, setScrapedData] = useState(null);

  useEffect(() => {
    let observer;
    if (isOpen) {
      scrapeLeetCode();
      
      let lastUrl = window.location.href;
      const titleNode = document.querySelector('title');
      
      observer = new MutationObserver(() => {
        if (window.location.href !== lastUrl) {
          lastUrl = window.location.href;
          setTimeout(() => scrapeLeetCode(), 1500);
        }
      });

      if (titleNode) {
        observer.observe(titleNode, { childList: true });
      }
    }
    
    return () => {
      if (observer) observer.disconnect();
    };
  }, [isOpen]);

  const scrapeLeetCode = () => {
    // 1. Title
    let title = document.title.replace(' - LeetCode', '').trim();
    
    // 2. Difficulty
    let difficulty = 'Not specified';
    const badges = document.querySelectorAll('[class*="difficulty"]');
    for (let b of badges) {
      if (['Easy', 'Medium', 'Hard'].includes(b.innerText.trim())) {
        difficulty = b.innerText.trim();
        break;
      }
    }

    // 3. Tags
    const tags = [];
    document.querySelectorAll('a[href*="/tag/"]').forEach(a => {
      if (a.innerText && a.innerText.length < 30) tags.push(a.innerText.trim());
    });

    // 4. Description
    let descriptionPreview = '';
    let fullDescription = '';
    const descEl = document.querySelector('[data-track-load="description_content"]');
    if (descEl) {
      fullDescription = descEl.innerText;
      descriptionPreview = fullDescription.substring(0, 150) + '...';
    } else {
      fullDescription = document.querySelector('meta[name="description"]')?.content || 'No description found.';
      descriptionPreview = fullDescription.substring(0, 150) + (fullDescription.length > 150 ? '...' : '');
    }

    // 5. Code (Monaco Editor)
    let code = '';
    const codeLines = document.querySelectorAll('.view-lines .view-line');
    if (codeLines.length > 0) {
      code = Array.from(codeLines).map(line => line.textContent).join('\\n');
    }

    setScrapedData({
      title,
      url: window.location.href,
      difficulty,
      tags: Array.from(new Set(tags)), // remove duplicates
      descriptionPreview,
      fullDescription,
      code
    });
  };

  const handleSave = () => {
    setIsSaving(true);
    setSaveStatus('');

    if (chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: "saveNote", data: scrapedData }, (response) => {
        setIsSaving(false);
        setSaveStatus('✓ Saved!');
        setTimeout(() => setSaveStatus(''), 3000);
      });
    } else {
      console.warn("Chrome runtime not found.");
      setIsSaving(false);
      setSaveStatus('Error: No Extension');
      setTimeout(() => setSaveStatus(''), 3000);
    }
  };

  return (
    <div className="leetnote-container">
      {!isOpen && (
        <button 
          className="leetnote-floating-btn"
          onClick={() => setIsOpen(true)}
        >
          LeetNote 🚀
        </button>
      )}

      <div className={`leetnote-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h3>LeetNote Hub</h3>
          <div>
            <button className="refresh-btn" onClick={() => {setScrapedData(null); setTimeout(() => scrapeLeetCode(), 500)}} title="Force Refresh" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', marginRight: '10px' }}>🔄</button>
            <button className="close-btn" onClick={() => setIsOpen(false)} title="Close panel">✖</button>
          </div>
        </div>
        
        <div className="sidebar-content">
          {scrapedData ? (
            <div className="scraped-preview">
              <h4 className="preview-title">{scrapedData.title}</h4>
              
              <div className="preview-meta">
                <span className={`badge ${scrapedData.difficulty.toLowerCase()}`}>
                  {scrapedData.difficulty}
                </span>
                {scrapedData.tags.map(tag => (
                  <span key={tag} className="tag-badge">#{tag}</span>
                ))}
              </div>

              <div className="preview-box">
                <strong>Description Preview:</strong>
                <p>{scrapedData.descriptionPreview}</p>
              </div>

              {scrapedData.code && (
                <div className="preview-box code-box">
                  <strong>Code Scraped:</strong>
                  <pre>
                    <code>{scrapedData.code.substring(0, 100)}...</code>
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <p className="sidebar-desc">Scraping page data...</p>
          )}
          
          <button 
            className="save-btn" 
            onClick={handleSave}
            disabled={isSaving || !scrapedData}
          >
            {isSaving ? 'Saving...' : saveStatus || 'Save to LeetNote'}
          </button>
        </div>
      </div>
    </div>
  );
}
