/* A little us. Plain JavaScript, no dependencies and no automatic audio. */
(() => {
    'use strict';
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const loveDialog = $('#love-dialog');
    const photoDialog = $('#photo-dialog');
    const toast = $('#toast');
    let toastTimer;

    function notify(message) {
        toast.textContent = message;
        toast.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3500);
    }

    // Navigation stays useful without JavaScript; only the compact mobile menu needs it.
    const menuButton = $('.menu-toggle');
    const menu = $('#mobile-menu');
    const closeMenu = () => {
        menu.hidden = true;
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.setAttribute('aria-label', 'Open navigation');
    };
    menuButton.addEventListener('click', () => {
        menu.hidden = !menu.hidden;
        menuButton.setAttribute('aria-expanded', String(!menu.hidden));
        menuButton.setAttribute('aria-label', menu.hidden ? 'Open navigation' : 'Close navigation');
    });
    $$('a', menu).forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('click', event => {
        if (!menu.hidden && !menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !menu.hidden) { closeMenu(); menuButton.focus(); }
    });
    window.matchMedia('(min-width: 601px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

    if ('IntersectionObserver' in window) {
        document.documentElement.classList.add('js');
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.09 });
        $$('.reveal').forEach(element => observer.observe(element));
    }

    // Native dialogs provide Escape, focus trapping, and focus return to the opener.
    $$('dialog').forEach(dialog => {
        $('[data-close]', dialog).addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', event => {
            const box = dialog.getBoundingClientRect();
            if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
        });
    });

    let welcomeOpen = false;
    function openNote(title, message, art = 'envelope', welcome = false) {
        welcomeOpen = welcome;
        $('#dialog-title').textContent = title;
        $('#dialog-message').textContent = message;
        $('#dialog-art-use').setAttribute('href', `#art-${art}`);
        $('#dialog-eyebrow').textContent = welcome ? 'A LITTLE SOMETHING, JUST FOR YOU' : 'A LITTLE GIFT, A WHOLE LOT OF LOVE';
        $('#dialog-continue').textContent = welcome ? 'Let’s turn the page →' : 'Keep this close ♡';
        loveDialog.showModal();
    }
    $$('[data-open="welcome"]').forEach(button => button.addEventListener('click', () => {
        openNote('You’ve got a little love.', "I made this for you to celebrate my favorite day with you: every 10th of the month! Take your time going through it. There's a little piece of my heart on every page.", 'envelope', true);
    }));
    $('#dialog-continue').addEventListener('click', () => {
        loveDialog.close();
        if (welcomeOpen) {
            $('#gifts').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
            $('#gifts-title').setAttribute('tabindex', '-1');
            $('#gifts-title').focus({ preventScroll: true });
        }
    });
    $$('[data-gift]').forEach(button => button.addEventListener('click', () => {
        const art = { letter: 'envelope', bear: 'bear', flowers: 'bouquet' }[button.dataset.gift];
        openNote(button.dataset.title, button.dataset.message, art);
        button.classList.add('is-opened');
        if (button.dataset.gift === 'flowers') burstHearts(12);
    }));

    // Photo frames are view-only; configured images and placeholders share the same preview dialog.
    function renderPhotoDialog(button) {
        const preview = $('#photo-dialog-preview');
        preview.className = 'photo-dialog-preview';
        preview.replaceChildren();
        const image = $('img', button);
        if (image && !image.hidden) {
            const enlarged = document.createElement('img');
            enlarged.src = image.src;
            enlarged.alt = button.dataset.caption;
            preview.append(enlarged);
        } else {
            const placeholder = $('.photo-placeholder', button).cloneNode(true);
            placeholder.hidden = false;
            preview.append(placeholder);
            preview.classList.add(...[...button.classList].filter(name => name.startsWith('tone-')));
        }
        $('#photo-dialog-caption').textContent = button.dataset.caption;
    }
    $$('[data-photo]').forEach(button => {
        button.addEventListener('click', () => {
            renderPhotoDialog(button);
            photoDialog.showModal();
        });
        const image = $('img', button);
        if (image) {
            const fallback = () => {
                image.hidden = true;
                $('.photo-placeholder', button).hidden = false;
                button.setAttribute('aria-label', `View: ${button.dataset.label}`);
            };
            image.addEventListener('error', fallback);
            if (image.complete && image.naturalWidth === 0) fallback();
        }
    });

    // Real local audio. A single element prevents two songs playing at once.
    const audio = $('#scrapbook-audio');
    const player = $('#music-player');
    const seek = $('#player-seek');
    const tracks = $$('[data-song]');
    let activeTrack = null;
    let isSeeking = false;
    const time = seconds => {
        if (!Number.isFinite(seconds)) return '0:00';
        return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
    };
    function syncMusic() {
        tracks.forEach(track => {
            const active = track === activeTrack;
            const playing = active && !audio.paused;
            track.closest('.song-card').classList.toggle('is-active', active);
            track.classList.toggle('is-playing', playing);
            track.setAttribute('aria-pressed', String(playing));
            track.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${track.dataset.title}`);
        });
        player.classList.toggle('is-playing', !audio.paused);
        $('#player-toggle').setAttribute('aria-label', audio.paused ? 'Play music' : 'Pause music');
    }
    async function playTrack(track) {
        if (activeTrack === track) {
            if (!audio.paused) { audio.pause(); return; }
        } else {
            audio.pause();
            activeTrack = track;
            audio.src = track.dataset.audio;
            $('#player-title').textContent = track.dataset.title;
            $('#player-artist').textContent = track.dataset.artist;
            $('#player-current').textContent = '0:00';
            $('#player-duration').textContent = '0:00';
            seek.value = '0';
            isSeeking = false;
        }
        player.hidden = false;
        try { await audio.play(); }
        catch (error) {
            if (error.name !== 'AbortError') notify('This song couldn’t play. Try another little tune.');
        }
        syncMusic();
    }
    tracks.forEach(track => track.addEventListener('click', () => playTrack(track)));
    $('#player-toggle').addEventListener('click', () => { if (activeTrack) playTrack(activeTrack); });
    $('#player-next').addEventListener('click', () => playTrack(tracks[(tracks.indexOf(activeTrack) + 1) % tracks.length]));
    $('#player-close').addEventListener('click', () => {
        audio.pause(); audio.currentTime = 0; player.hidden = true;
        isSeeking = false;
        if (activeTrack) activeTrack.focus({ preventScroll: true });
    });
    audio.addEventListener('play', syncMusic);
    audio.addEventListener('pause', syncMusic);
    audio.addEventListener('error', () => { syncMusic(); notify('This song isn’t available right now. Try another.'); });
    audio.addEventListener('ended', () => { syncMusic(); seek.value = '0'; });
    audio.addEventListener('loadedmetadata', () => { $('#player-duration').textContent = time(audio.duration); });
    audio.addEventListener('timeupdate', () => {
        if (!isSeeking) {
            $('#player-current').textContent = time(audio.currentTime);
            if (Number.isFinite(audio.duration) && audio.duration > 0) seek.value = String(audio.currentTime / audio.duration * 100);
        }
    });
    seek.addEventListener('input', event => {
        isSeeking = true;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
            $('#player-current').textContent = time(Number(event.target.value) / 100 * audio.duration);
        }
    });
    seek.addEventListener('change', event => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
            audio.currentTime = Number(event.target.value) / 100 * audio.duration;
        }
        isSeeking = false;
    });
    let favorites = [];
    try {
        const saved = JSON.parse(localStorage.getItem('little-us-favorites') || '[]');
        if (Array.isArray(saved)) favorites = saved.filter(id => typeof id === 'string');
    } catch { /* Private mode and disabled browser storage are supported. */ }
    $$('[data-favorite]').forEach(button => {
        button.setAttribute('aria-pressed', String(favorites.includes(button.dataset.favorite)));
        button.addEventListener('click', () => {
            const id = button.dataset.favorite;
            const selected = !favorites.includes(id);
            favorites = selected ? [...favorites, id] : favorites.filter(item => item !== id);
            button.setAttribute('aria-pressed', String(selected));
            try { localStorage.setItem('little-us-favorites', JSON.stringify(favorites)); } catch { /* Optional persistence. */ }
            notify(selected ? 'Kept close to your heart. ♡' : 'Removed from your favorites.');
        });
    });

    function burstHearts(count = 22) {
        if (reducedMotion.matches) return;
        const container = $('#heart-burst');
        // Limit decorative nodes even if someone repeatedly clicks.
        container.replaceChildren();
        for (let index = 0; index < count; index++) {
            const heart = document.createElement('span');
            heart.className = 'burst-heart';
            heart.textContent = index % 4 === 0 ? '✧' : '♡';
            heart.style.setProperty('--left', `${8 + Math.random() * 84}%`);
            heart.style.setProperty('--color', ['#b87088', '#d3a0ae', '#d1b192'][index % 3]);
            heart.style.setProperty('--size', `${17 + Math.random() * 25}px`);
            heart.style.setProperty('--duration', `${3 + Math.random() * 2}s`);
            heart.style.setProperty('--delay', `${Math.random() * .8}s`);
            heart.style.setProperty('--rotate', `${Math.random() * 80 - 40}deg`);
            heart.addEventListener('animationend', () => heart.remove(), { once: true });
            container.append(heart);
        }
    }
    $('#send-love').addEventListener('click', () => {
        burstHearts();
        $('#love-reply').textContent = 'And a little more. And a little more. Always. ♡';
    });

    // Calendar days are calculated in the configured timezone, not the visitor's.
    function updateDayCounter() {
        const start = document.body.dataset.startDate;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '')) return;
        const startDate = new Date(`${start}T00:00:00Z`);
        if (!Number.isFinite(startDate.getTime()) || startDate.toISOString().slice(0, 10) !== start) return;
        try {
            const parts = new Intl.DateTimeFormat('en', { timeZone: document.body.dataset.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
            const part = type => parts.find(item => item.type === type).value;
            const today = Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')));
            const days = Math.floor((today - startDate.getTime()) / 86400000);
            if (days < 0) return;
            const counter = $('#day-counter');
            counter.textContent = days === 0 ? 'Today, our story begins. ♡' : `${days.toLocaleString()} ${days === 1 ? 'day' : 'days'} of choosing you. And counting. ♡`;
            counter.hidden = false;
        } catch { /* A missing date or invalid timezone never interrupts the story. */ }
    }
    updateDayCounter();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) updateDayCounter(); });
})();
