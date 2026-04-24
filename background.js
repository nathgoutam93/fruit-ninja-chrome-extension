chrome.action.onClicked.addListener(async (tab) => {
  toggleGame(tab.id);
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-game") {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      toggleGame(tab.id);
    });
  }
});

async function toggleGame(tabId) {
  chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}
