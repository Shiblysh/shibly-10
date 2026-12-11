/* Shared interactivity for the Kawsar Shibly multi-page site.
   Every block is guarded so the same file can be loaded on any page. */
(function () {
  'use strict';

  /* 1. Mobile navigation drawer ------------------------------------------ */
  var mobileMenuBtn = document.getElementById('mobile-menu-btn');
  var mobileMenu = document.getElementById('mobile-menu');
  var menuIconOpen = document.getElementById('menu-icon-open');
  var menuIconClose = document.getElementById('menu-icon-close');

  function toggleMobileMenu() {
    if (!mobileMenu) return;
    var isHidden = mobileMenu.classList.toggle('hidden');
    if (menuIconOpen) menuIconOpen.classList.toggle('hidden', !isHidden);
    if (menuIconClose) menuIconClose.classList.toggle('hidden', isHidden);
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
  }

  if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', toggleMobileMenu);

  document.querySelectorAll('.mobile-link').forEach(function (link) {
    link.addEventListener('click', function () {
      if (mobileMenu && !mobileMenu.classList.contains('hidden')) toggleMobileMenu();
    });
  });

  /* Mobile services sub-menu */
  var mobileServicesToggle = document.getElementById('mobile-services-toggle');
  var mobileServicesList = document.getElementById('mobile-services-list');
  var mobileServicesChevron = document.getElementById('mobile-services-chevron');

  if (mobileServicesToggle && mobileServicesList) {
    mobileServicesToggle.addEventListener('click', function () {
      mobileServicesList.classList.toggle('hidden');
      if (mobileServicesChevron) mobileServicesChevron.classList.toggle('rotate-180');
    });
  }

  /* 2. Preselect the service on the contact form ------------------------- */
  function preselectService(serviceName) {
    var selectEl = document.getElementById('service-select');
    if (!selectEl) return;
    var match = Array.prototype.find.call(selectEl.options, function (option) {
      return option.value === serviceName;
    });
    if (match) selectEl.value = serviceName;
  }
  window.preselectService = preselectService;

  var requestedService = new URLSearchParams(window.location.search).get('service');
  if (requestedService) {
    preselectService(requestedService);
    var targetForm = document.getElementById('contact-form');
    if (targetForm && !window.location.hash) {
      targetForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /* 3. Works filter tabs ------------------------------------------------- */
  var filterButtons = document.querySelectorAll('.filter-btn');
  var caseCards = document.querySelectorAll('.case-card');

  filterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var filter = btn.getAttribute('data-filter');

      filterButtons.forEach(function (b) {
        b.classList.remove('bg-blue-600', 'text-white', 'shadow-xs');
        b.classList.add('bg-slate-100', 'text-slate-700');
      });
      btn.classList.remove('bg-slate-100', 'text-slate-700');
      btn.classList.add('bg-blue-600', 'text-white', 'shadow-xs');

      caseCards.forEach(function (card) {
        var categories = (card.getAttribute('data-category') || '').split(' ');
        card.classList.toggle('hidden', !(filter === 'all' || categories.indexOf(filter) !== -1));
      });
    });
  });

  /* 4. FAQ accordion ----------------------------------------------------- */
  document.querySelectorAll('.faq-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panel = btn.nextElementSibling;
      var chevron = btn.querySelector('.faq-chevron');
      var isExpanded = btn.getAttribute('aria-expanded') === 'true';

      btn.setAttribute('aria-expanded', String(!isExpanded));
      if (panel) panel.classList.toggle('hidden', isExpanded);
      if (chevron) {
        chevron.classList.toggle('rotate-180', !isExpanded);
        chevron.classList.toggle('text-blue-600', !isExpanded);
        chevron.classList.toggle('text-slate-400', isExpanded);
      }
    });
  });

  /* Open the FAQ item referenced by the URL hash, if any */
  if (window.location.hash && window.location.hash.indexOf('faq') !== -1) {
    var faqSection = document.getElementById('faq');
    if (faqSection) faqSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* 5. Download the hero SVG --------------------------------------------- */
  var downloadSvgBtn = document.getElementById('download-svg-btn');
  if (downloadSvgBtn) {
    downloadSvgBtn.addEventListener('click', function () {
      try {
        var svgEl = document.getElementById('hero-ranking-svg');
        var serializer = new XMLSerializer();
        var source = serializer.serializeToString(svgEl);
        if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
          source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
        }
        var blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'website-ranking-up-hero.svg';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('SVG download error:', err);
      }
    });
  }

  /* 6. Contact / audit form validation ----------------------------------- */
  var contactForm = document.getElementById('contact-form');
  var formError = document.getElementById('form-error');
  var formSuccess = document.getElementById('form-success');

  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (formError) formError.classList.add('hidden');
      if (formSuccess) formSuccess.classList.add('hidden');

      var nameEl = document.getElementById('full-name');
      var emailEl = document.getElementById('email');
      var messageEl = document.getElementById('project-details');

      var name = nameEl ? nameEl.value.trim() : '';
      var email = emailEl ? emailEl.value.trim() : '';
      var message = messageEl ? messageEl.value.trim() : '';
      var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!name || !email || !message) {
        if (formError) {
          formError.textContent = 'Please fill in your name, email address, and project goals.';
          formError.classList.remove('hidden');
        }
        return;
      }

      if (!emailPattern.test(email)) {
        if (formError) {
          formError.textContent = 'Please enter a valid email address.';
          formError.classList.remove('hidden');
        }
        return;
      }

      // Send the message to the server (saved in MongoDB via /api/contact)
      var submitBtn = contactForm.querySelector('button[type="submit"]');
      var submitLabel = submitBtn ? submitBtn.querySelector('.submit-label') : null;
      var originalLabel = submitLabel ? submitLabel.textContent : '';
      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = 'Sending...';

      var websiteEl = document.getElementById('website-link');
      var serviceEl = document.getElementById('service-select');
      var payload = {
        name: name,
        email: email,
        website: websiteEl ? websiteEl.value.trim() : '',
        service: serviceEl ? serviceEl.value : '',
        message: message,
        page: window.location.pathname
      };

      fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Request failed');
          if (formSuccess) formSuccess.classList.remove('hidden');
          contactForm.reset();
          if (requestedService) preselectService(requestedService);
        })
        .catch(function () {
          if (formError) {
            formError.textContent = 'Sorry, your message could not be sent right now. Please email hello@kawsershibly.com instead.';
            formError.classList.remove('hidden');
          }
        })
        .then(function () {
          if (submitBtn) submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = originalLabel;
        });
    });
  }

  /* 7. Scroll reveal ----------------------------------------------------- */
  var revealElements = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('active');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealElements.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    revealElements.forEach(function (el) {
      el.classList.add('active');
    });
  }

  /* 6. Dynamic CMS content loader (from MongoDB via /api/content) -------- */
  function loadDynamicContent() {
    var cmsNodes = document.querySelectorAll('[data-cms]');
    if (!cmsNodes.length) return;
    fetch('/api/content')
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load CMS content');
        return res.json();
      })
      .then(function (data) {
        cmsNodes.forEach(function (el) {
          var key = el.getAttribute('data-cms');
          if (!key) return;
          var parts = key.split('.');
          var val = data;
          for (var i = 0; i < parts.length; i++) {
            if (val && typeof val === 'object' && parts[i] in val) {
              val = val[parts[i]];
            } else {
              val = null;
              break;
            }
          }
          if (typeof val === 'string' && val.trim() !== '') {
            el.textContent = val;
          }
        });
      })
      .catch(function () {
        // Silently fall back to static HTML content
      });
  }

  loadDynamicContent();
})();
