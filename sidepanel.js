// Quick Note Taker - Sidepanel JavaScript
class QuickNoteTaker {
  constructor() {
    this.notes = [];
    this.currentEditId = null;
    this.init();
  }

  async init() {
    await this.loadNotes();
    this.setupEventListeners();
    this.renderNotes();
  }

  // Setup all event listeners
  setupEventListeners() {
    // Save button
    document.getElementById('save-btn').addEventListener('click', () => this.saveNote());
    
    // Keyboard shortcut (Ctrl+Enter to save)
    document.getElementById('note-content').addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        this.saveNote();
      }
    });

    // Grab URL button
    document.getElementById('grab-url-btn').addEventListener('click', () => this.grabCurrentUrl());

    // Search input
    document.getElementById('search-input').addEventListener('input', (e) => {
      this.renderNotes(e.target.value);
    });

    // Sort select
    document.getElementById('sort-select').addEventListener('change', () => {
      this.renderNotes();
    });

    // Export button
    document.getElementById('export-btn').addEventListener('click', () => this.exportNotes());

    // Clear all button
    document.getElementById('clear-all-btn').addEventListener('click', () => this.clearAllNotes());
  }

  // Load notes from Chrome storage
  async loadNotes() {
    try {
      const result = await chrome.storage.local.get('notes');
      this.notes = result.notes || [];
    } catch (error) {
      console.error('Error loading notes:', error);
      this.notes = [];
    }
  }

  // Save notes to Chrome storage
  async saveNotesToStorage() {
    try {
      await chrome.storage.local.set({ notes: this.notes });
    } catch (error) {
      console.error('Error saving notes:', error);
      this.showToast('Failed to save notes', 'error');
    }
  }

  // Save a new note or update existing
  async saveNote() {
    const titleInput = document.getElementById('note-title');
    const contentInput = document.getElementById('note-content');
    const tagsInput = document.getElementById('note-tags');

    const title = titleInput.value.trim();
    const content = contentInput.value.trim();
    const tags = tagsInput.value.split(',').map(t => t.trim()).filter(t => t);

    if (!content) {
      this.showToast('Please enter note content', 'error');
      return;
    }

    if (this.currentEditId) {
      // Update existing note
      const noteIndex = this.notes.findIndex(n => n.id === this.currentEditId);
      if (noteIndex !== -1) {
        this.notes[noteIndex] = {
          ...this.notes[noteIndex],
          title: title || 'Untitled',
          content,
          tags,
          updatedAt: new Date().toISOString()
        };
        this.showToast('Note updated successfully!', 'success');
      }
      this.currentEditId = null;
      document.getElementById('save-btn').innerHTML = '<span>💾 Save Note</span>';
    } else {
      // Create new note
      const newNote = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2),
        title: title || 'Untitled',
        content,
        tags,
        url: await this.getCurrentTabUrl(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this.notes.unshift(newNote); // Add to beginning
      this.showToast('Note saved successfully!', 'success');
    }

    await this.saveNotesToStorage();
    this.clearInputs();
    this.renderNotes();
  }

  // Get current tab URL
  async getCurrentTabUrl() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return tab?.url || '';
    } catch (error) {
      return '';
    }
  }

  // Grab current page URL and add to note
  async grabCurrentUrl() {
    const url = await this.getCurrentTabUrl();
    const contentInput = document.getElementById('note-content');
    const currentContent = contentInput.value;
    
    if (url) {
      const urlLine = `\n\n🔗 Source: ${url}`;
      contentInput.value = currentContent + urlLine;
      this.showToast('URL added to note', 'success');
    }
  }

  // Clear input fields
  clearInputs() {
    document.getElementById('note-title').value = '';
    document.getElementById('note-content').value = '';
    document.getElementById('note-tags').value = '';
  }

  // Render notes list
  renderNotes(searchTerm = '') {
    const notesList = document.getElementById('notes-list');
    const emptyState = document.getElementById('empty-state');
    const noteCount = document.getElementById('note-count');

    // Sort notes
    const sortSelect = document.getElementById('sort-select');
    const sortType = sortSelect ? sortSelect.value : 'newest';
    
    let sortedNotes = [...this.notes];
    
    switch (sortType) {
      case 'oldest':
        sortedNotes.reverse();
        break;
      case 'alphabetical':
        sortedNotes.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'newest':
      default:
        // Already sorted newest first
        break;
    }

    // Filter by search term
    let filteredNotes = sortedNotes;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filteredNotes = sortedNotes.filter(note => 
        note.title.toLowerCase().includes(term) ||
        note.content.toLowerCase().includes(term) ||
        note.tags.some(tag => tag.toLowerCase().includes(term))
      );
    }

    // Update note count
    noteCount.textContent = `${this.notes.length} note${this.notes.length !== 1 ? 's' : ''}`;

    // Show empty state or notes
    if (filteredNotes.length === 0) {
      notesList.innerHTML = '';
      emptyState.classList.add('visible');
      return;
    }

    emptyState.classList.remove('visible');
    notesList.innerHTML = filteredNotes.map(note => this.createNoteHTML(note)).join('');

    // Attach event listeners to note buttons
    filteredNotes.forEach(note => {
      const noteElement = document.querySelector(`[data-note-id="${note.id}"]`);
      if (noteElement) {
        const editBtn = noteElement.querySelector('.edit-btn');
        const deleteBtn = noteElement.querySelector('.delete-btn');
        
        if (editBtn) editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.editNote(note.id);
        });
        
        if (deleteBtn) deleteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.deleteNote(note.id);
        });
      }
    });
  }

  // Create HTML for a single note
  createNoteHTML(note) {
    const date = new Date(note.createdAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const urlDisplay = note.url ? `
      <a href="${note.url}" target="_blank" class="note-url">
        🔗 ${new URL(note.url).hostname}
      </a>
    ` : '';

    const tagsDisplay = note.tags.length > 0 ? `
      <div class="note-tags">
        ${note.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
      </div>
    ` : '';

    return `
      <div class="note-item" data-note-id="${note.id}">
        <div class="note-header">
          <div class="note-title">${this.escapeHtml(note.title)}</div>
          <div class="note-actions">
            <button class="edit-btn" title="Edit">✏️</button>
            <button class="delete-btn" title="Delete">🗑️</button>
          </div>
        </div>
        <div class="note-content">${this.escapeHtml(note.content)}</div>
        ${urlDisplay}
        ${tagsDisplay}
        <div class="note-date">${date}</div>
      </div>
    `;
  }

  // Edit a note
  editNote(id) {
    const note = this.notes.find(n => n.id === id);
    if (!note) return;

    document.getElementById('note-title').value = note.title;
    document.getElementById('note-content').value = note.content;
    document.getElementById('note-tags').value = note.tags.join(', ');
    
    this.currentEditId = id;
    document.getElementById('save-btn').innerHTML = '<span>💾 Update Note</span>';
    
    // Scroll to top
    document.querySelector('.input-section').scrollIntoView({ behavior: 'smooth' });
  }

  // Delete a note
  async deleteNote(id) {
    if (!confirm('Are you sure you want to delete this note?')) return;
    
    this.notes = this.notes.filter(n => n.id !== id);
    await this.saveNotesToStorage();
    this.renderNotes();
    this.showToast('Note deleted', 'success');
  }

  // Clear all notes
  async clearAllNotes() {
    if (this.notes.length === 0) {
      this.showToast('No notes to clear', 'error');
      return;
    }
    
    if (!confirm(`Are you sure you want to delete all ${this.notes.length} notes? This cannot be undone.`)) return;
    
    this.notes = [];
    await this.saveNotesToStorage();
    this.renderNotes();
    this.showToast('All notes cleared', 'success');
  }

  // Export notes to JSON file
  async exportNotes() {
    if (this.notes.length === 0) {
      this.showToast('No notes to export', 'error');
      return;
    }

    const dataStr = JSON.stringify(this.notes, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quick-notes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    this.showToast('Notes exported successfully!', 'success');
  }

  // Utility: Escape HTML to prevent XSS
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Show toast notification
  showToast(message, type = 'success') {
    // Remove existing toasts
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    // Trigger animation
    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    // Remove after delay
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new QuickNoteTaker();
});