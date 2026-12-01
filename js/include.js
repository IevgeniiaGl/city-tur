// Highlight the selected anchor without interfering with native navigation.
document.querySelectorAll('.location-nav').forEach((nav) => {
    const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
    function updateActive() {
        const selected = links.find(link => link.hash === window.location.hash)
            || links.find(link => link.hash === '#about') || links[0];
        links.forEach(link => {
            const active = link === selected;
            link.classList.toggle('active', active);
            if (active) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    }
    window.addEventListener('hashchange', updateActive);
    updateActive();
});

// Native scrolling supports touch, trackpads and keyboard navigation.
document.querySelectorAll('.location-gallery--carousel').forEach(gallery => {
    const strip = gallery.querySelector('.gallery-grid');
    const previous = gallery.querySelector('.location-gallery__prev');
    const next = gallery.querySelector('.location-gallery__next');
    const update = () => {
        previous.disabled = strip.scrollLeft <= 1;
        next.disabled = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 1;
    };
    const move = direction => {
        const photo = strip.querySelector('img');
        if (!photo) return;
        const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
        strip.scrollBy({
            left: direction * (photo.getBoundingClientRect().width + gap),
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        });
    };
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    strip.addEventListener('scroll', update, {passive: true});
    new ResizeObserver(update).observe(strip);
    update();
});

// Preview-only forms: validate locally without transmitting visitor data.
document.querySelectorAll('.booking-form').forEach(form => {
    const date = form.querySelector('[name="date"]');
    const now = new Date();
    date.min = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    // Hotel form: check-out is at least one day after check-in.
    const checkout = form.querySelector('[name="checkout"]');
    if (checkout) {
        const nextDay = value => {
            const day = new Date(value + 'T00:00:00Z');
            day.setUTCDate(day.getUTCDate() + 1);
            return day.toISOString().slice(0, 10);
        };
        const sync = () => {
            checkout.min = nextDay(date.value || date.min);
            if (checkout.value && checkout.value < checkout.min) checkout.value = '';
        };
        date.addEventListener('change', sync);
        sync();
    }
    // "Забронировать" on a room card selects that room in the form.
    document.querySelectorAll('[data-book-room]').forEach(link => link.addEventListener('click', () => {
        const room = form.querySelector('[name="room"]');
        if (room) room.value = link.dataset.bookRoom;
    }));
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        form.querySelector('.booking-status').textContent = form.dataset.status || 'Данные заполнены. Заявка не отправлена: для подтверждения бронирования позвоните в ресторан.';
    });
});

document.querySelectorAll('.location-sidebar__form').forEach(form => {
    const card = form.closest('.location-sidebar--contact');
    const compact = matchMedia('(max-width: 767px)');
    // On phones the card shows only the button; the first tap reveals the fields.
    form.querySelector('.location-sidebar__button').addEventListener('click', event => {
        if (!compact.matches || card.classList.contains('is-open')) return;
        event.preventDefault();
        card.classList.add('is-open');
        form.querySelector('input').focus();
    });
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        showRequestSent();
        form.reset();
        form.querySelectorAll('.qty__input').forEach(input => input.dispatchEvent(new Event('change')));
    });
});

// Confirmation pop-up after a request is sent (one shared dialog per page).
function showRequestSent() {
    let dialog = document.querySelector('.request-dialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.className = 'request-dialog';
        dialog.setAttribute('aria-labelledby', 'request-dialog-title');
        dialog.innerHTML = `
            <div class="request-dialog__icon" aria-hidden="true">✓</div>
            <h2 class="request-dialog__title" id="request-dialog-title">Заявка отправлена</h2>
            <p class="request-dialog__text">Администратор увидит вашу заявку в ближайшее время и перезвонит вам.</p>
            <button type="button" class="btn btn--primary btn--lg request-dialog__button">Хорошо</button>`;
        document.body.append(dialog);
        dialog.querySelector('.request-dialog__button').addEventListener('click', () => dialog.close());
        // A click on the dimmed backdrop closes the dialog too.
        dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    }
    dialog.showModal();
}

// Show the first three paragraphs of a description; the rest open on demand.
document.querySelectorAll('.location-about').forEach(about => {
    const paragraphs = Array.from(about.querySelectorAll('.section-description'));
    if (paragraphs.length <= 3) return;
    const rest = paragraphs.slice(3);
    rest.forEach(p => p.classList.add('is-collapsed'));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'read-more';
    button.textContent = 'Читать всё';
    paragraphs[2].after(button);
    button.addEventListener('click', () => {
        rest.forEach(p => p.classList.remove('is-collapsed'));
        button.remove();
    });
});

// List / map view switch (map view is not built yet; only the state changes).
document.querySelectorAll('.locations-view-switch').forEach(group => {
    const buttons = Array.from(group.querySelectorAll('button'));
    buttons.forEach(button => button.addEventListener('click', () => {
        buttons.forEach(b => {
            b.classList.toggle('active', b === button);
            b.setAttribute('aria-pressed', String(b === button));
        });
    }));
});

// Tag lists show one row (two on phones); the rest open with a button.
document.querySelectorAll('.page-tags:not(.location-tags__list)').forEach(tags => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'page-tags__more';
    button.textContent = 'Показать все';
    button.hidden = true;
    tags.after(button);
    const update = () => {
        if (tags.classList.contains('is-expanded')) return;
        button.hidden = tags.scrollHeight <= tags.clientHeight + 1;
    };
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
        const expanded = tags.classList.toggle('is-expanded');
        button.textContent = expanded ? 'Свернуть' : 'Показать все';
        button.setAttribute('aria-expanded', String(expanded));
        if (!expanded) update();
    });
    new ResizeObserver(update).observe(tags);
});

// Guests stepper: − / + buttons within the input's min and max; updates the card price.
document.querySelectorAll('.qty').forEach(qty => {
    const input = qty.querySelector('.qty__input');
    const [minus, plus] = qty.querySelectorAll('.qty__btn');
    const min = Number(input.min) || 1;
    const max = Number(input.max) || 99;
    // The card price (data-unit-price) is multiplied by the number of guests.
    const price = qty.closest('.location-sidebar')?.querySelector('[data-unit-price]');
    const total = price?.querySelector('.event-sidebar-price__value');
    const sync = () => {
        const value = Math.min(max, Math.max(min, Math.round(Number(input.value)) || min));
        input.value = value;
        minus.disabled = value <= min;
        plus.disabled = value >= max;
        if (total) total.textContent = (Number(price.dataset.unitPrice) * value).toLocaleString('ru-RU');
    };
    qty.querySelectorAll('.qty__btn').forEach(button => button.addEventListener('click', () => {
        input.value = Number(input.value) + Number(button.dataset.step);
        sync();
    }));
    input.addEventListener('change', sync);
    sync();
});

// Move the same contact card between desktop and mobile positions.
document.querySelectorAll('.location-details').forEach(details => {
    const title = details.querySelector('.location-about__title');
    const contacts = details.querySelector('.location-details__contacts');
    const about = details.querySelector('.location-about');
    if (!title || !contacts || !about) return;
    const desktopPosition = document.createComment('Desktop contact card position');
    contacts.before(desktopPosition);
    const mobile = matchMedia('(max-width: 1024px)');
    const cardAnchor = about.querySelector('.location-inline-contacts') || title;
    const align = () => {
        if (mobile.matches) {
            if (cardAnchor.nextElementSibling !== contacts) cardAnchor.after(contacts);
            contacts.style.paddingTop = '0px';
        } else {
            if (contacts.parentElement !== details) desktopPosition.after(contacts);
            contacts.style.paddingTop = Math.max(0,
                title.getBoundingClientRect().top - contacts.getBoundingClientRect().top) + 'px';
        }
    };
    new ResizeObserver(align).observe(about);
    mobile.addEventListener('change', align);
    window.addEventListener('resize', align);
    document.fonts.ready.then(align);
    align();
});

function initializeHeaderMenu() {
    const header = document.querySelector('.header');
    const toggle = header?.querySelector('.header__toggle');
    const menu = header?.querySelector('.header__menu');
    // Mark the menu item of the current page (shown in orange).
    const page = location.pathname.split('/').pop() || 'index.html';
    header?.querySelectorAll('.nav a').forEach(link => {
        if (link.getAttribute('href') === page) link.setAttribute('aria-current', 'page');
    });
    if (!toggle || !menu) return;
    const setOpen = open => {
        header.classList.toggle('header--menu-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', event => { if (event.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
            setOpen(false);
            toggle.focus();
        }
    });
    document.addEventListener('click', event => { if (!header.contains(event.target)) setOpen(false); });
    matchMedia('(max-width: 1100px)').addEventListener('change', () => setOpen(false));
}

// Header dropdowns ("Места", "Активности"): hover with a mouse; click, touch and keyboard use the button.
document.querySelectorAll('.nav__item').forEach(item => {
    const toggle = item.querySelector('.nav__toggle');
    const desktop = matchMedia('(min-width: 1101px)');
    let hovered = false;
    const setOpen = open => {
        item.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
    };
    const onHover = inside => event => {
        if (event.pointerType !== 'mouse' || !desktop.matches) return;
        hovered = inside;
        setOpen(inside);
    };
    item.addEventListener('pointerenter', onHover(true));
    item.addEventListener('pointerleave', onHover(false));
    toggle.addEventListener('click', event => {
        // A mouse click must not close the list that hover has just opened.
        setOpen(hovered && event.detail > 0 ? true : !item.classList.contains('is-open'));
    });
    item.addEventListener('focusout', event => {
        if (desktop.matches && event.relatedTarget && !item.contains(event.relatedTarget)) setOpen(false);
    });
    item.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !item.classList.contains('is-open')) return;
        event.stopPropagation();
        setOpen(false);
        toggle.focus();
    });
    document.addEventListener('click', event => { if (!item.contains(event.target)) setOpen(false); });
    item.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setOpen(false)));
});

// Favourite heart: the card around it is a link, so the tap must not open the card.
document.querySelectorAll('.event-card__favorite').forEach(button => {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const on = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', on ? 'Убрать из избранного' : 'В избранное');
        button.textContent = on ? '♥' : '♡';
    });
});

initializeHeaderMenu();
