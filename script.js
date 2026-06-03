document.addEventListener('DOMContentLoaded', () => {
    const viewTriggers = document.querySelectorAll('[data-target]');
    const views = document.querySelectorAll('.view-section');
    const navBtns = document.querySelectorAll('.nav-btn');
    const sidebarIcons = document.querySelectorAll('.sidebar-menu .icon-slot[data-target]');

    // Video visibility observer to prevent lag
    const videoObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            const el = entry.target;
            if (entry.isIntersecting) {
                if (document.getElementById('gallery-view').classList.contains('active')) {
                    if (el.tagName === 'VIDEO') {
                        el.play().catch(() => {});
                    } else if (el.tagName === 'IFRAME') {
                        // Capture initial src if not already stored
                        if (!el.getAttribute('data-src-active')) {
                            el.setAttribute('data-src-active', el.src);
                        }
                        // Reload src to start playing if it was cleared
                        const src = el.getAttribute('data-src-active');
                        if (src && el.src !== src) el.src = src;
                    }
                }
            } else {
                if (el.tagName === 'VIDEO') {
                    el.pause();
                } else if (el.tagName === 'IFRAME') {
                    // Clear src to stop playback and save resources
                    if (el.src !== 'about:blank') {
                        el.setAttribute('data-src-active', el.src);
                        el.src = 'about:blank';
                    }
                }
            }
        });
    }, { threshold: 0.1 });

    function activateView(targetId) {
        views.forEach(v => v.classList.remove('active'));
        const targetView = document.getElementById(targetId);
        if (targetView) targetView.classList.add('active');

        // Music logic for Gallery view
        if (targetId === 'gallery-view') {
            // If music is playing, remember that we should resume it later and pause now
            if (isPlaying) {
                audio.pause();
                if (equalizer) equalizer.classList.remove('playing');
                if (playerBox) playerBox.classList.remove('playing');
                if (playIcon) playIcon.className = 'fa-solid fa-play';
                // Note: we don't change isPlaying to false because we want to know it WAS playing
            }
        } else {
            // If we are leaving gallery and music was supposed to be playing
            if (isPlaying) {
                audio.play().catch(() => {});
                if (equalizer) equalizer.classList.add('playing');
                if (playerBox) playerBox.classList.add('playing');
                if (playIcon) playIcon.className = 'fa-solid fa-pause';
            }
        }

        // Optimized autoplay: only play visible videos (including YT iframes)
        if (targetId === 'gallery-view') {
            document.querySelectorAll('.gallery-item video, .gallery-item .yt-thumb-player').forEach(v => {
                videoObserver.observe(v);
            });
        } else {
            // Stop all videos when leaving gallery
            document.querySelectorAll('.gallery-item video, .gallery-item .yt-thumb-player').forEach(v => {
                if (v.tagName === 'VIDEO') {
                    v.pause();
                } else if (v.tagName === 'IFRAME') {
                    if (v.src !== 'about:blank') {
                        v.setAttribute('data-src-active', v.src);
                        v.src = 'about:blank';
                    }
                }
                videoObserver.unobserve(v);
            });
        }

        navBtns.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-target') === targetId);
        });

        sidebarIcons.forEach(icon => {
            icon.classList.toggle('active', icon.getAttribute('data-target') === targetId);
        });

        if (targetId && (targetId.startsWith('rules-') || targetId === 'new-rules')) {
            const homeIcon = document.querySelector('.sidebar-menu .icon-slot[data-target="home"]');
            if (homeIcon) homeIcon.classList.add('active');
        }

        if (targetId === 'home') {
            const homeNav = document.querySelector('.nav-btn[data-target="home"]');
            if (homeNav) homeNav.classList.add('active');
            const homeSidebar = document.querySelector('.sidebar-menu .icon-slot[data-target="home"]');
            if (homeSidebar) homeSidebar.classList.add('active');
        }
    }

    viewTriggers.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = btn.getAttribute('data-target');
            if (targetId) activateView(targetId);
        });
    });

    // ── SEARCH ──────────────────────────────────────────────
    const searchInput   = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');

    const ruleIndex = [];
    document.querySelectorAll('.view-section').forEach(section => {
        const sectionId = section.id;
        const headerEl  = section.querySelector('.rules-header');
        if (!headerEl) return;
        const sectionLabel = headerEl.textContent.trim();

        section.querySelectorAll('.rule-card').forEach(card => {
            const title = card.querySelector('h4') ? card.querySelector('h4').textContent.trim() : '';
            const body  = card.querySelector('p')  ? card.querySelector('p').textContent.trim()  : '';
            ruleIndex.push({ sectionId, sectionLabel, title, body, card });
        });
    });

    function highlight(text, query) {
        if (!query) return text;
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return text.replace(new RegExp(`(${escaped})`, 'gi'),
            '<mark style="background:#ff2a40;color:#fff;border-radius:3px;padding:0 2px;">$1</mark>');
    }

    function renderResults(query) {
        searchResults.innerHTML = '';
        const q = query.trim().toLowerCase();

        if (!q) {
            searchResults.style.display = 'none';
            return;
        }

        const matches = ruleIndex.filter(r =>
            r.title.toLowerCase().includes(q) || r.body.toLowerCase().includes(q)
        );

        if (matches.length === 0) {
            searchResults.innerHTML = `<div class="sr-empty">No rules found for "<strong>${query}</strong>"</div>`;
            searchResults.style.display = 'block';
            return;
        }

        matches.forEach(r => {
            const item = document.createElement('div');
            item.className = 'sr-item';
            const snippet = r.body.length > 110 ? r.body.slice(0, 110) + '…' : r.body;
            item.innerHTML = `
                <div class="sr-section">${r.sectionLabel}</div>
                <div class="sr-title">${highlight(r.title, query)}</div>
                <div class="sr-body">${highlight(snippet, query)}</div>
            `;

            item.addEventListener('click', () => {
                activateView(r.sectionId);
                searchInput.value = '';
                searchResults.style.display = 'none';

                setTimeout(() => {
                    r.card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    r.card.style.transition  = 'border-color 0.3s, box-shadow 0.3s';
                    r.card.style.borderColor = '#ff2a40';
                    r.card.style.boxShadow   = '0 0 25px rgba(255,42,64,0.6)';
                    setTimeout(() => {
                        r.card.style.borderColor = '';
                        r.card.style.boxShadow   = '';
                    }, 2200);
                }, 80);
            });

            searchResults.appendChild(item);
        });

        searchResults.style.display = 'block';
    }

    if (searchInput) {
        searchInput.addEventListener('input', () => renderResults(searchInput.value));

        searchInput.addEventListener('focus', () => {
            if (searchInput.value.trim()) renderResults(searchInput.value);
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-box')) {
                searchResults.style.display = 'none';
            }
        });

        searchResults.addEventListener('mousedown', (e) => e.preventDefault());
    }
    // ────────────────────────────────────────────────────────

    // Theme Toggle
    const themeToggle = document.getElementById('theme-toggle');
    const tabletFrame = document.querySelector('.tablet-frame');

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            tabletFrame.classList.toggle('light-theme');
            themeToggle.classList.add('active');
            setTimeout(() => themeToggle.classList.remove('active'), 200);
        });
    }

    // ── GALLERY & LIGHTBOX ──────────────────────────────────
    const galleryTabs  = document.querySelectorAll('.gallery-tab');
    const galleryItems = document.querySelectorAll('.gallery-item');
    const lightbox      = document.getElementById('media-lightbox');
    const lbContainer  = document.getElementById('lightbox-media-container');
    const lbClose      = lightbox.querySelector('.lightbox-close');
    const lbOverlay    = lightbox.querySelector('.lightbox-overlay');

    // Tab Filtering
    galleryTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            galleryTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const filter = tab.getAttribute('data-filter');
            galleryItems.forEach(item => {
                const category = item.getAttribute('data-category');
                if (filter === 'all' || category === filter) {
                    item.style.display = 'block';
                    item.style.animation = 'fadeInUp 0.6s ease forwards';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    });

    // Lightbox Logic
    function openLightbox(element) {
        lbContainer.innerHTML = '';
        const isVideo = element.classList.contains('video');
        const videoType = element.getAttribute('data-video-type');
        
        // Pause all background gallery videos to save performance
        document.querySelectorAll('.gallery-item video, .gallery-item .yt-thumb-player').forEach(v => {
            if (v.tagName === 'VIDEO') {
                v.pause();
            } else if (v.tagName === 'IFRAME') {
                if (v.src !== 'about:blank') {
                    v.setAttribute('data-src-active', v.src);
                    v.src = 'about:blank';
                }
            }
        });

        // Disable background glow animations for performance
        document.querySelectorAll('.ambient-glow').forEach(glow => {
            glow.style.display = 'none';
        });

        if (isVideo) {
            if (videoType === 'youtube') {
                const videoId = element.getAttribute('data-src');
                const iframe = document.createElement('iframe');
                // Added parameters to hide as much YouTube UI as possible
                iframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&enablejsapi=1&origin=${window.location.origin}`;
                iframe.width = "100%";
                iframe.height = "100%";
                iframe.frameBorder = "0";
                iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
                iframe.allowFullscreen = true;
                lbContainer.appendChild(iframe);
            } else {
                const originalVideo = element.querySelector('video');
                const newVideo = document.createElement('video');
                newVideo.src = originalVideo.src;
                newVideo.controls = true;
                newVideo.loop = true;
                newVideo.style.width = '100%';
                newVideo.style.height = '100%';
                newVideo.preload = 'auto'; // Preload for smoother start
                lbContainer.appendChild(newVideo);
                
                newVideo.oncanplay = () => {
                    newVideo.classList.add('ready');
                };

                // Small delay to let transition finish before playing
                setTimeout(() => {
                    newVideo.play().catch(() => {});
                }, 300);
            }
        } else {
            const originalImg = element.querySelector('img');
            const newImg = document.createElement('img');
            newImg.src = originalImg.src;
            lbContainer.appendChild(newImg);
        }

        lightbox.classList.add('active');
        tabletFrame.classList.add('lightbox-active'); // Add blur to tablet content
        document.body.style.overflow = 'hidden'; // Prevent scrolling
    }

    function closeLightbox() {
        lightbox.classList.remove('active');
        tabletFrame.classList.remove('lightbox-active'); // Remove blur from tablet content
        
        // Re-enable background animations
        document.querySelectorAll('.ambient-glow').forEach(glow => {
            glow.style.display = 'block';
        });

        // Resume visible gallery videos
        if (document.getElementById('gallery-view').classList.contains('active')) {
            document.querySelectorAll('.gallery-item video, .gallery-item .yt-thumb-player').forEach(v => {
                // The observer will handle playing them if they are visible
                videoObserver.unobserve(v);
                videoObserver.observe(v);
            });
        }

        setTimeout(() => {
            lbContainer.innerHTML = '';
            document.body.style.overflow = '';
        }, 400); // Wait for animation
    }

    galleryItems.forEach(item => {
        item.addEventListener('click', () => openLightbox(item));
    });

    lbClose.addEventListener('click', closeLightbox);
    lbOverlay.addEventListener('click', closeLightbox);

    // Prevent closing when clicking the media itself
    lbContainer.addEventListener('click', (e) => e.stopPropagation());

    // ────────────────────────────────────────────────────────

    // Particles (disabled for performance)
    const particleContainer = document.getElementById('particles');
    if (particleContainer) particleContainer.style.display = 'none';

    // ── NOLIFE SOUND SYSTEM ─────────────────────────────────
    const audio         = document.getElementById('nolife-audio');
    const playBtn       = document.getElementById('play-pause-btn');
    const playIcon      = document.getElementById('play-icon');
    const trackTitle    = document.getElementById('track-title');
    const trackArtist   = document.getElementById('track-artist');
    const currentTimeEl = document.getElementById('current-time');
    const durationEl    = document.getElementById('duration-time');
    const seekFill      = document.getElementById('seek-fill');
    const seekThumb     = document.getElementById('seek-thumb');
    const seekBar       = document.getElementById('seek-bar');
    const equalizer     = document.getElementById('equalizer');
    const playerBox     = document.getElementById('mp-card');
    const muteBtn       = document.getElementById('mute-btn');
    const volumeIcon    = document.getElementById('volume-icon');
    const volSlider     = document.getElementById('volume-slider');
    const volLabel      = document.getElementById('vol-label');

    if (!audio || !playBtn) return;

    // ── Track List ───────────────────────────────────────────
    const tracks = [
        { title: 'NOLIFE', artist: 'NOLIFE RP', src: 'NOLIFE.mp3' }
    ];

    let currentTrack = 0;
    let isPlaying    = false;
    let isMuted      = false;
    let lastVolume   = 0.10;

    // Set initial volume to 10%
    audio.volume = 0.10;

    // ── Helpers ──────────────────────────────────────────────
    function formatTime(sec) {
        if (isNaN(sec) || sec < 0) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return m + ':' + (s < 10 ? '0' : '') + s;
    }

    function updateVolSliderFill(val) {
        if (volSlider) {
            volSlider.value = val;
            volSlider.style.background =
                `linear-gradient(90deg, #ff2a40 ${val}%, rgba(255,255,255,0.08) ${val}%)`;
        }
    }

    function updateVolIcon(vol, muted) {
        if (!volumeIcon) return;
        if (muted || vol === 0)  volumeIcon.className = 'fa-solid fa-volume-xmark';
        else if (vol < 0.35)     volumeIcon.className = 'fa-solid fa-volume-off';
        else if (vol < 0.65)     volumeIcon.className = 'fa-solid fa-volume-low';
        else                     volumeIcon.className = 'fa-solid fa-volume-high';
    }

    function loadTrack(index) {
        const t = tracks[index];
        audio.src = t.src;
        if (trackTitle)  trackTitle.textContent  = t.title;
        if (trackArtist) trackArtist.textContent = t.artist;
        if (seekFill)  seekFill.style.width = '0%';
        if (seekThumb) seekThumb.style.left = '0%';
        if (currentTimeEl) currentTimeEl.textContent = '0:00';
        if (durationEl)    durationEl.textContent    = '0:00';
    }

    function setPlaying(state) {
        isPlaying = state;
        if (state) {
            audio.play().catch(() => {});
            if (playIcon)   playIcon.className = 'fa-solid fa-pause';
            if (equalizer)  equalizer.classList.add('playing');
            if (playerBox)  playerBox.classList.add('playing');
        } else {
            audio.pause();
            if (playIcon)   playIcon.className = 'fa-solid fa-play';
            if (equalizer)  equalizer.classList.remove('playing');
            if (playerBox)  playerBox.classList.remove('playing');
        }
    }

    // ── Controls ─────────────────────────────────────────────
    playBtn.addEventListener('click', () => setPlaying(!isPlaying));
    audio.addEventListener('ended', () => setPlaying(false));

    // ── Progress ──────────────────────────────────────────────
    audio.addEventListener('timeupdate', () => {
        if (!audio.duration) return;
        const pct = (audio.currentTime / audio.duration) * 100;
        if (seekFill)      seekFill.style.width      = pct + '%';
        if (seekThumb)     seekThumb.style.left      = pct + '%';
        if (currentTimeEl) currentTimeEl.textContent = formatTime(audio.currentTime);
    });

    audio.addEventListener('loadedmetadata', () => {
        if (durationEl) durationEl.textContent = formatTime(audio.duration);
    });

    if (seekBar) {
        seekBar.addEventListener('click', (e) => {
            if (!audio.duration) return;
            const rect = seekBar.getBoundingClientRect();
            const pct  = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            audio.currentTime = pct * audio.duration;
        });
    }

    // ── Volume ────────────────────────────────────────────────
    if (volSlider) {
        updateVolSliderFill(10); // 10% initial fill

        volSlider.addEventListener('input', () => {
            const val      = parseInt(volSlider.value, 10);
            const fraction = val / 100;
            audio.volume   = fraction;
            audio.muted    = false;
            isMuted        = false;
            lastVolume     = fraction;
            if (volLabel) volLabel.textContent = val + '%';
            updateVolSliderFill(val);
            updateVolIcon(fraction, false);
        });
    }

    if (muteBtn) {
        muteBtn.addEventListener('click', () => {
            isMuted     = !isMuted;
            audio.muted = isMuted;
            if (isMuted) {
                updateVolIcon(audio.volume, true);
            } else {
                const restoreVal = Math.round(lastVolume * 100);
                updateVolSliderFill(restoreVal);
                if (volLabel) volLabel.textContent = restoreVal + '%';
                updateVolIcon(audio.volume, false);
            }
        });
    }

    // ── Init: load track, set 10% UI, then auto-play ─────────
    updateVolIcon(0.10, false);
    if (volLabel) volLabel.textContent = '10%';
    loadTrack(currentTrack);

    // Attempt immediate autoplay at 10% volume
    audio.play().then(() => {
        setPlaying(true);
    }).catch(() => {
        // Browser blocked autoplay — start on first user interaction
        const autoplayFallback = () => {
            if (!isPlaying) {
                audio.play().then(() => setPlaying(true)).catch(() => {});
            }
            document.removeEventListener('click', autoplayFallback);
        };
        document.addEventListener('click', autoplayFallback);
    });
    // ─────────────────────────────────────────────────────────
});
