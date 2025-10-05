;(() => {
	// URL patterns to identify ad/video loaders.
	const AD_IFRAME_PATTERNS = [
		/googlesyndication\.com/i,
		/doubleclick\.net/i,
		/g\.doubleclick\.net/i,
		/googletagservices\.com/i,
		/adnxs\.com/i,
		/rubiconproject\.com/i,
		/pubmatic\.com/i,
		/moatads\.com/i,
		/mookie1\.com/i,

		// Featured video / video ad stacks (likely on Fandom)
		/cdn\.jwplayer\.com/i,
		/jwplatform\.com/i,
		/jwplayer\.com/i,
		/imasdk\.googleapis\.com/i,
		/spotxchange\.com/i,
		/spotx\.tv/i,
		/playwire\.com/i,
		/featured-video/i,
	]

	// DOM targets to erase.
	const AD_SELECTORS = [
		// General ad containers
		'div[id^="top-ads"]',
		'#top-ads-container',
		'#bottom-ads',
		'.bottom-ads-container',
		'.ad-slot',
		'div[class*="ad-slot"]',
		'.gpt-ad',
		'[data-ad]',
		'[data-ad-slot]',
		'[data-native-ad]',
		'[aria-label="Advertisement"]',
		'.advertisement',
		'.ad',
		'.rail-ads',
		'.rail-module__ad',
		'aside[class*="rail"] .rail-module .ad',
		'.banner-notifications__ad',
		'.mixed-content-footer',
		'div[data-google-query-id]',

		// Featured video blocks
		'.featured-video',
		'.featured-video__player-container',
		'.featured-video__wrapper',
		'.featured-video__atf',
		'.featured-video__btf',
		'section:has(.featured-video__player-container)',
	]

	const isAdSrc = (src = '') => AD_IFRAME_PATTERNS.some(rx => rx.test(src))

	const nukeScriptsAndIframes = (root = document) => {
		root
			.querySelectorAll('script, iframe, link[rel="preload"][as="script"]')
			.forEach(el => {
				const src = el.getAttribute('src') || el.getAttribute('href') || ''
				if (isAdSrc(src)) el.remove()
			})
	}

	const purge = (root = document) => {
		AD_SELECTORS.forEach(sel =>
			root.querySelectorAll(sel).forEach(el => el.remove()),
		)
		nukeScriptsAndIframes(root)
	}

	const blockInsertion = node => {
		if (!(node instanceof Element)) return false

		// If the node itself matches ad containers.
		const joined = AD_SELECTORS.join(',')
		if (node.matches?.(joined)) {
			node.remove()
			return true
		}

		// If it's a script/iframe/link with suspicious src.
		const tag = node.tagName
		const src = node.getAttribute?.('src') || node.getAttribute?.('href') || ''
		if (
			(tag === 'SCRIPT' ||
				tag === 'IFRAME' ||
				(tag === 'LINK' &&
					node.rel === 'preload' &&
					node.getAttribute('as') === 'script')) &&
			isAdSrc(src)
		) {
			node.remove()
			return true
		}

		// Scan any descendants (handles container insertions).
		purge(node)
		return false
	}

	// Early interception: patch DOM append APIs.
	const patch = (proto, method) => {
		const orig = proto[method]
		Object.defineProperty(proto, method, {
			value: function (child, ...rest) {
				if (blockInsertion(child)) return child
				return orig.call(this, child, ...rest)
			},
		})
	}
	patch(Element.prototype, 'appendChild')
	patch(Element.prototype, 'insertBefore')

	// Initial sweep.
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', () => purge(document), {
			once: true,
		})
	} else {
		purge(document)
	}

	// Observe dynamic mutations and attribute src/href flips.
	const target = document.documentElement || document.body
	if (target) {
		const mo = new MutationObserver(muts => {
			for (const m of muts) {
				if (m.addedNodes) m.addedNodes.forEach(blockInsertion)
				if (m.type === 'attributes' && m.target instanceof Element) {
					const t = m.target
					if (
						t.tagName === 'SCRIPT' ||
						t.tagName === 'IFRAME' ||
						t.tagName === 'LINK'
					) {
						blockInsertion(t)
					}
					const joined = AD_SELECTORS.join(',')
					if (t.matches?.(joined)) t.remove()
				}
			}
		})
		mo.observe(target, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['src', 'href', 'class', 'id', 'style'],
		})
	}
})()
