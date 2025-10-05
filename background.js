// Inject CSS + remover script for target domain only.
const MATCHER = /^(https:\/\/multicrew-tank-combat\.fandom\.com\/)/i

async function inject(tabId) {
	try {
		await chrome.scripting.insertCSS({
			target: { tabId, allFrames: true },
			files: ['hide.css'],
		})
		await chrome.scripting.executeScript({
			target: { tabId, allFrames: true },
			files: ['remover.js'],
		})
	} catch (_) {
		// Ignore tabs we can't touch (web store, chrome://, etc.)
	}
}

// On full load.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
	if (changeInfo.status === 'complete' && tab.url && MATCHER.test(tab.url)) {
		inject(tabId)
	}
})

// On SPA / same-document navigations.
chrome.webNavigation.onCommitted.addListener(details => {
	if (details.frameId === 0 && MATCHER.test(details.url)) {
		inject(details.tabId)
	}
})
