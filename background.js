// Background Service Worker for Quick Note Taker
// Handles keyboard shortcuts and context menus

// Install event - set up context menu and side panel behavior
chrome.runtime.onInstalled.addListener(function () {
  console.log('Quick Note Taker installed!');

  // Set side panel behavior to open on click
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.error(error));
  }

  // Remove existing menus and create new one
  chrome.contextMenus.removeAll(function () {
    chrome.contextMenus.create({
      id: 'quick-note',
      title: 'Add to Quick Notes',
      contexts: ['selection']
    });
  });
});

// Set side panel behavior to open on click - runs when service worker starts
if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error(error));
}

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId === 'quick-note') {
    var selectedText = info.selectionText;

    // Open sidepanel
    if (chrome.sidePanel && chrome.sidePanel.open) {
      chrome.sidePanel.open({ windowId: tab.windowId });
    }

    // Store the selected text temporarily
    chrome.storage.local.set({
      quickNoteDraft: selectedText,
      quickNoteUrl: tab.url
    });
  }
});