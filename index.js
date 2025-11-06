/* Centralized site scripts: preloader, swiper init, mobile nav and analytics setup */

(function(){
	'use strict';

	/* Google Analytics (gtag) bootstrap: create dataLayer and gtag function so calls are safe before library loads */
	window.dataLayer = window.dataLayer || [];
	function gtag(){ dataLayer.push(arguments); }
	window.gtag = window.gtag || gtag;
	try{
		gtag('js', new Date());
		gtag('config', 'G-XXXXXXXXXX'); // replace with your GA ID
	}catch(e){ console.warn('gtag init error', e); }

	/* Preloader: fade out on DOMContentLoaded or window.load, with fallback timeout */
	function hidePreloader(){
		try{
			var p = document.getElementById('preloader');
			if(!p) return;
			p.style.transition = 'opacity 300ms ease';
			p.style.opacity = '0';
			setTimeout(function(){ if(p && p.parentNode) p.parentNode.removeChild(p); }, 350);
		}catch(e){ console.error('hidePreloader error', e); }
	}

	document.addEventListener('DOMContentLoaded', hidePreloader);
	window.addEventListener('load', hidePreloader);
	setTimeout(hidePreloader, 6000);

	/* Initialize Swiper carousel if available */
	function initSwiper(){
		if(typeof Swiper === 'undefined') return;
		try{
			new Swiper('.hero-swiper', {
				loop: true,
				autoplay: { delay: 5000, disableOnInteraction: false },
				pagination: { el: '.swiper-pagination', clickable: true },
				navigation: { nextEl: '.swiper-button-next', prevEl: '.swiper-button-prev' },
				effect: 'fade',
				fadeEffect: { crossFade: true }
			});
		}catch(err){ console.error('Swiper init failed:', err); }
	}

	// init when DOM ready
	if(document.readyState === 'loading'){
		document.addEventListener('DOMContentLoaded', initSwiper);
	} else {
		initSwiper();
	}

	/* Mobile navigation toggle behavior */
	function initMobileNav(){
		var navToggle = document.querySelector('.nav-toggle');
		var mainNav = document.querySelector('.main-nav');
		if (!navToggle || !mainNav) return;

		navToggle.addEventListener('click', function(){
			mainNav.classList.toggle('open');
			document.body.classList.toggle('nav-open');
		});

		// Close mobile menu when a link is clicked
		var links = mainNav.querySelectorAll('a');
		links.forEach(function(link){
			link.addEventListener('click', function(){
				if (window.innerWidth <= 768) {
					mainNav.classList.remove('open');
					document.body.classList.remove('nav-open');
				}
			});
		});

		// Close menu on resize if enlarged
		window.addEventListener('resize', function(){
			if (window.innerWidth > 768) {
				mainNav.classList.remove('open');
				document.body.classList.remove('nav-open');
			}
		});
	}

	initMobileNav();

	// expose helpers to re-initialize page components after route swaps
	window.__initSwiper = initSwiper;

	window.__attachLeaderClicks = function(){
		var cards = document.querySelectorAll('.pastor-card');
		cards.forEach(function(card){
			card.style.cursor = 'pointer';
			// remove previous listeners by cloning node fallback (simple approach)
			// To avoid duplicate listeners, replace with a fresh node
			var newCard = card.cloneNode(true);
			card.parentNode.replaceChild(newCard, card);
			newCard.addEventListener('click', function(e){
				if(e.target.closest && e.target.closest('a')) return;
				history.pushState({}, '', '/lideres');
				if(window.__loadRoute) window.__loadRoute('/lideres');
			});
		});
	};

	window.__initPageComponents = function(){
		try{
			if(window.__initSwiper) window.__initSwiper();
			if(window.__attachLeaderClicks) window.__attachLeaderClicks();
		}catch(e){console.error('initPageComponents error', e);}
	};

	// store original main HTML for /home route when DOM is ready
	document.addEventListener('DOMContentLoaded', function(){
		var m = document.querySelector('main');
		window.__ORIGINAL_MAIN_HTML = m ? m.innerHTML : '';
	});

})();

/* --- Simple client-side router that fetches content from primeiraigreja.org.br --- */
(function(){
	'use strict';

	// helper to render HTML into the main container
	function renderHTML(container, html){
		container.innerHTML = html;
	}

	function extractMainFromHTML(text){
		try{
			var parser = new DOMParser();
			var doc = parser.parseFromString(text, 'text/html');
			// try common containers
			var main = doc.querySelector('main') || doc.querySelector('#main') || doc.querySelector('.container') || doc.body;
			return main ? main.innerHTML : text;
		}catch(e){
			return text;
		}
	}

	// make loadRoute accessible to other helpers
	function loadRoute(path){
		var mainContainer = document.querySelector('main');
		if(!mainContainer) return;

		// show loading
		mainContainer.innerHTML = '<div style="padding:60px;text-align:center;">Carregando conteúdo...</div>';

		// special: if path is /home render original main HTML (always prefer index.html)
		if(path === '/home'){
			if(window.__ORIGINAL_MAIN_HTML){
				renderHTML(mainContainer, window.__ORIGINAL_MAIN_HTML);
				if(window.__initPageComponents) window.__initPageComponents();
				window.scrollTo(0,0);
				return;
			}

			// If ORIGINAL_MAIN_HTML isn't available (race or direct /home load),
			// fetch the site's index.html and extract its <main> to render the same content.
			// After scheduling this fetch we must return to avoid falling back to ./routes/home.html.
			fetch('./index.html', { cache: 'no-store' })
				.then(function(resp){
					if(!resp.ok) throw new Error('Could not fetch index.html');
					return resp.text();
				})
				.then(function(text){
					var extracted = extractMainFromHTML(text);
					renderHTML(mainContainer, extracted);
					if(window.__initPageComponents) window.__initPageComponents();
					window.scrollTo(0,0);
				})
				.catch(function(err){
					console.warn('Failed to load index.html for /home:', err);
					// If fetching index.html fails, show a friendly message rather than falling
					// back to a local routes/home.html (we removed that file by design).
					var errHtml = '<div style="padding:40px;text-align:center;max-width:800px;margin:0 auto;">\n                        <h2>Erro ao carregar a página inicial</h2>\n                        <p>Não foi possível carregar o conteúdo principal. Tente recarregar a página.</p>\n                    </div>';
					renderHTML(mainContainer, errHtml);
				});
			return; // ensure we don't continue to the generic local route fetch
		}

		// First try local route file under ./routes
		var safePath = path.replace(/^\//,''); // remove leading /
		var localURL = './routes/' + (safePath || 'home') + '.html';

		fetch(localURL, { cache: 'no-store' })
			.then(function(resp){
				if(!resp.ok) throw new Error('Local not found');
				return resp.text();
			})
			.then(function(text){
				renderHTML(mainContainer, text);
				if(window.__initPageComponents) window.__initPageComponents();
				window.scrollTo(0,0);
			})
			.catch(function(){
				// Local route not found — show a friendly 404 and link back to home
				var notFound = '\n                    <div style="padding:40px;text-align:center;max-width:800px;margin:0 auto;">\n                        <h2>Página não encontrada</h2>\n                        <p>O conteúdo solicitado ("' + path + '") não existe no site local.</p>\n                        <p><a href="/home" data-router="true">Voltar para a página inicial</a></p>\n                    </div>\n                ';
				renderHTML(mainContainer, notFound);
				// Re-attach router handlers for the generated link
				if(window.__initPageComponents) window.__initPageComponents();
			});
	}

	function navigateTo(path){
		if(window.location.pathname === path) return;
		history.pushState({}, '', path);
		loadRoute(path);
	}

	// expose loadRoute to other helpers
	window.__loadRoute = loadRoute;

	// Intercept clicks on links with data-router="true"
	document.addEventListener('click', function(e){
		var a = e.target.closest && e.target.closest('a');
		if(!a) return;
		if(a.getAttribute('data-router') === 'true'){
			e.preventDefault();
			var href = a.getAttribute('href') || '/';
			navigateTo(href);
		}
	});


	// Handle back/forward
	window.addEventListener('popstate', function(){
		loadRoute(window.location.pathname);
	});

	// Ensure /home is our primary index route. If user is at root, replace to /home.
	if(window.location.pathname === '/' || window.location.pathname === '/index.html'){
		history.replaceState({}, '', '/home');
	}

	// Initialize: if current path matches one of our SPA routes, load it
	var spaRoutes = ['/home','/historia','/lideranca','/boletins','/documentos','/lideres','/missoes','/podcasts','/videos','/contato'];
	if(spaRoutes.indexOf(window.location.pathname) !== -1){
		// If we're on /home but the original main HTML hasn't been captured yet,
		// wait for DOMContentLoaded to ensure window.__ORIGINAL_MAIN_HTML is available.
		if(window.location.pathname === '/home' && !window.__ORIGINAL_MAIN_HTML){
			document.addEventListener('DOMContentLoaded', function(){
				// small delay to allow the ORIGINAL_MAIN_HTML handler to run
				setTimeout(function(){ loadRoute('/home'); }, 0);
			});
		} else {
			loadRoute(window.location.pathname);
		}
	}

	// Ensure leader clicks are attached after DOM ready using exposed helper
	if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ if(window.__attachLeaderClicks) window.__attachLeaderClicks(); });
	else if(window.__attachLeaderClicks) window.__attachLeaderClicks();

})();


