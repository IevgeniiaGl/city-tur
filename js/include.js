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

document.querySelectorAll('.location-sidebar__form').forEach(form => initRequestForm(form));

function initRequestForm(form) {
    const card = form.closest('.location-sidebar--contact');
    const compact = matchMedia('(max-width: 767px)');
    // Booking date: no earlier than today.
    const date = form.querySelector('[name="date"]');
    if (date) {
        const now = new Date();
        date.min = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    }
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
        // Inside the booking pop-up: close it first, then confirm.
        form.closest('.booking-dialog')?.close();
        showRequestSent();
        form.reset();
        form.querySelectorAll('.qty__input').forEach(input => input.dispatchEvent(new Event('change')));
    });
}

// "Иду" on an event card: the same request form as on the event page, in a pop-up.
document.addEventListener('click', event => {
    const link = event.target.closest('.event-card__button');
    if (!link) return;
    const card = link.closest('.event-card');
    if (!card) return;
    event.preventDefault();
    openBookingDialog(card);
});

function openBookingDialog(card) {
    document.querySelector('.booking-dialog')?.remove();
    const text = selector => card.querySelector(selector)?.textContent.trim() || '';
    const escape = value => value.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    const title = text('h3');
    const details = [text('.event-card__date'), text('.event-card__company')].filter(Boolean).join(' · ');
    const unitPrice = parseInt(text('.event-card__price').replace(/\s/g, ''), 10);
    // No fixed date on the card ("Каждую пятницу", "По выходным", "Под заказ"):
    // the visitor picks the date and time in the form.
    const when = text('.event-card__date');
    const needsDate = !/^\d/.test(when);
    const dateFields = needsDate ? `
                    <div class="booking-dialog__row">
                        <label class="location-sidebar__field"><span class="location-sidebar__field-label">Дата <span class="location-sidebar__req" aria-hidden="true">*</span></span><input class="input" type="date" name="date" required></label>
                        <label class="location-sidebar__field"><span class="location-sidebar__field-label">Время <span class="location-sidebar__req" aria-hidden="true">*</span></span><input class="input" type="time" name="time" step="900" required></label>
                    </div>` : '';
    const price = unitPrice
        ? `<div class="event-sidebar-price" data-unit-price="${unitPrice}" aria-live="polite"><span class="event-sidebar-price__value">${unitPrice}</span> <span>MDL</span></div>`
        : '';

    const dialog = document.createElement('dialog');
    dialog.className = 'booking-dialog';
    dialog.setAttribute('aria-labelledby', 'booking-dialog-title');
    dialog.innerHTML = `
        <div class="location-details booking-dialog__inner">
            <aside class="location-sidebar location-sidebar--contact is-open" aria-label="Заявка на участие">
                <button type="button" class="booking-dialog__close" aria-label="Закрыть">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
                </button>
                <h3 class="location-sidebar__title" id="booking-dialog-title">Принять участие</h3>
                <p class="booking-dialog__event"><strong>${escape(title)}</strong>${details ? `<br>${escape(details)}` : ''}</p>
                ${price}
                <form class="location-sidebar__form">
                    <label class="location-sidebar__field"><span class="location-sidebar__field-label">Имя <span class="location-sidebar__req" aria-hidden="true">*</span></span><input class="input" type="text" name="name" placeholder="Как к вам обращаться" autocomplete="name" required></label>
                    <label class="location-sidebar__field"><span class="location-sidebar__field-label">Телефон <span class="location-sidebar__req" aria-hidden="true">*</span></span><input class="input" type="tel" name="phone" placeholder="+373 __ ___ ___" autocomplete="tel" inputmode="tel" required></label>
                    <label class="location-sidebar__field"><span class="location-sidebar__field-label">E-mail <span class="location-sidebar__req" aria-hidden="true">*</span></span><input class="input" type="email" name="email" placeholder="Для подтверждения заявки" autocomplete="email" required></label>
                    ${dateFields}
                    <div class="location-sidebar__field"><span class="location-sidebar__field-label" id="booking-guests-label">Количество гостей</span><div class="qty" role="group" aria-labelledby="booking-guests-label"><button type="button" class="qty__btn" data-step="-1" aria-label="Меньше гостей">−</button><input class="qty__input" type="number" name="guests" value="1" min="1" max="24" step="1" inputmode="numeric" aria-labelledby="booking-guests-label"><button type="button" class="qty__btn" data-step="1" aria-label="Больше гостей">+</button></div></div>
                    <label class="location-sidebar__field"><span class="location-sidebar__field-label">Пожелания</span><textarea class="input" name="message" rows="3" placeholder="Особый повод или пожелания"></textarea></label>
                    <button type="submit" class="location-sidebar__button btn btn--primary btn--lg"><span class="location-sidebar__button-label">Принять участие</span><span class="location-sidebar__button-label location-sidebar__button-label--mobile">Принять участие</span></button>
                </form>
            </aside>
        </div>`;
    document.body.append(dialog);

    initRequestForm(dialog.querySelector('.location-sidebar__form'));
    // Only the days the event runs: "Каждую пятницу" — Fridays, "По выходным" — Saturday and Sunday.
    const date = dialog.querySelector('[name="date"]');
    if (date) {
        const lower = when.toLowerCase();
        const days = lower.includes('пятниц') ? [5] : lower.includes('выходн') ? [0, 6] : null;
        const check = () => {
            const day = date.value ? new Date(date.value + 'T00:00:00').getDay() : null;
            date.setCustomValidity(days && day !== null && !days.includes(day)
                ? (days.length === 1 ? 'Мероприятие проходит по пятницам' : 'Мероприятие проходит по выходным') : '');
        };
        date.addEventListener('input', check);
        date.addEventListener('change', check);
    }
    dialog.querySelectorAll('.qty').forEach(initQty);
    dialog.querySelector('.booking-dialog__close').addEventListener('click', () => dialog.close());
    // A click on the dimmed backdrop closes the pop-up too.
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
    dialog.querySelector('input').focus();
}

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

// Tag lists show one row (two on phones). "Все" is the last tag of
// that row: tags that do not fit before it are hidden until it is pressed.
document.querySelectorAll('.page-tags:not(.location-tags__list)').forEach(tags => {
    const items = Array.from(tags.querySelectorAll('.page-tag'));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'page-tag page-tags__more';
    button.textContent = 'Все';
    button.setAttribute('aria-expanded', 'false');
    button.hidden = true;
    tags.append(button);

    const bottom = el => el.getBoundingClientRect().bottom - tags.getBoundingClientRect().top;
    const fits = limit => bottom(button) <= limit + 1;
    let busy = false;
    const update = () => {
        if (busy) return;
        busy = true;
        items.forEach(tag => tag.classList.remove('is-clipped'));
        if (tags.classList.contains('is-expanded')) {
            button.hidden = false;
        } else {
            const limit = parseFloat(getComputedStyle(tags).maxHeight);
            button.hidden = true;
            const last = items[items.length - 1];
            if (last && limit && bottom(last) > limit + 1) {
                button.hidden = false;
                for (let i = items.length - 1; i > 0 && !fits(limit); i--) {
                    items[i].classList.add('is-clipped');
                }
            }
        }
        busy = false;
    };

    button.addEventListener('click', () => {
        const expanded = tags.classList.toggle('is-expanded');
        button.textContent = expanded ? 'Свернуть' : 'Все';
        button.setAttribute('aria-expanded', String(expanded));
        update();
    });
    new ResizeObserver(update).observe(tags.parentElement);
    update();
    // Tag widths change once the web font arrives: measure again.
    if (document.fonts) document.fonts.ready.then(update);
});

// Events: filter cards by a date range ("Когда": Дата с / Дата по).
// A card has data-date (one day), data-date-end (runs until that day)
// or data-repeat (weekdays, 0 = Sunday).
document.querySelectorAll('.date-filter').forEach(filter => {
    const [from, to] = filter.querySelectorAll('.date-filter__input');
    const clear = filter.querySelector('.date-filter__clear');
    const section = filter.closest('main');
    const cards = Array.from(section.querySelectorAll('.event-card'));
    const count = section.querySelector('.locations-toolbar__count');
    const empty = section.querySelector('.events__empty');
    const today = new Date().toISOString().slice(0, 10);
    const day = 864e5;
    const time = value => value ? Date.parse(value + 'T00:00:00Z') : null;
    const plural = n => {
        const m10 = n % 10, m100 = n % 100;
        if (m10 === 1 && m100 !== 11) return 'мероприятие';
        if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'мероприятия';
        return 'мероприятий';
    };

    from.min = today;
    to.min = today;

    const matches = (card, start, end) => {
        const { date, dateEnd, repeat } = card.dataset;
        if (date) {
            const t = time(date);
            return (start === null || t >= start) && (end === null || t <= end);
        }
        if (dateEnd) return start === null || start <= time(dateEnd);
        if (repeat) {
            if (start === null || end === null) return true;
            const days = repeat.split(',').map(Number);
            for (let t = start; t <= end && t < start + 7 * day; t += day) {
                if (days.includes(new Date(t).getUTCDay())) return true;
            }
            return false;
        }
        return true;
    };

    const update = () => {
        from.classList.toggle('is-empty', !from.value);
        to.classList.toggle('is-empty', !to.value);
        to.min = from.value || today;
        from.max = to.value;
        clear.hidden = !from.value && !to.value;
        const start = time(from.value), end = time(to.value);
        let shown = 0;
        cards.forEach(card => {
            const visible = matches(card, start, end);
            card.hidden = !visible;
            if (visible) shown++;
        });
        if (count) count.textContent = `Найдено ${shown} ${plural(shown)}`;
        if (empty) empty.hidden = shown > 0;
    };

    from.addEventListener('change', update);
    to.addEventListener('change', update);
    clear.addEventListener('click', () => {
        from.value = '';
        to.value = '';
        update();
    });
    update();
});

// Guests stepper: − / + buttons within the input's min and max; updates the card price.
document.querySelectorAll('.qty').forEach(qty => initQty(qty));

function initQty(qty) {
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
}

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

// Home video: keep the still frame for visitors who ask for less motion.
document.querySelectorAll('.hero-video__media').forEach(video => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        video.removeAttribute('autoplay');
        video.pause();
    }
});

// "Contact us" below the event: go to the request form, unfolding it on phones
document.querySelectorAll('[data-open-request]').forEach(link => {
    link.addEventListener('click', event => {
        const card = document.querySelector(link.getAttribute('href') || '#request');
        if (!card) return;
        event.preventDefault();
        const button = card.querySelector('.location-sidebar__button');
        const folded = getComputedStyle(card.querySelector('.location-sidebar__field')).display === 'none';
        if (folded) button.click();
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        card.querySelector('[name="name"]').focus({ preventScroll: true });
    });
});

// Hotel rooms: «Бронь» puts the room into the booking card in the sidebar
// (title and hidden field) and marks that room's button.
document.querySelectorAll('.location-sidebar [name="room"]').forEach(input => {
    const card = input.closest('.location-sidebar');
    const title = card.querySelector('.location-sidebar__title');
    const links = document.querySelectorAll('[data-book-room]');
    links.forEach(link => link.addEventListener('click', () => {
        input.value = link.dataset.bookRoom;
        const name = link.closest('.room-card')?.querySelector('h3')?.textContent.trim();
        if (title && name) title.textContent = `Забронировать номер «${name}»`;
        links.forEach(other => other.classList.toggle('is-selected', other === link));
    }));
});

// Theme switch in the footer: light (default) / dark, remembered in localStorage.
(() => {
    const root = document.documentElement;
    const buttons = document.querySelectorAll('[data-theme-set]');
    const sync = () => buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.themeSet === root.dataset.theme)));
    buttons.forEach(btn => btn.addEventListener('click', () => {
        root.dataset.theme = btn.dataset.themeSet;
        try { localStorage.setItem('citytur-theme', btn.dataset.themeSet); } catch (e) {}
        sync();
    }));
    sync();
})();

// Hotel rooms: 3 cards visible, arrows scroll by one card.
document.querySelectorAll('.rooms').forEach(section => {
    const strip = section.querySelector('.rooms__grid');
    const previous = section.querySelector('.rooms__prev');
    const next = section.querySelector('.rooms__next');
    if (!strip || !previous || !next) return;
    const update = () => {
        previous.disabled = strip.scrollLeft <= 1;
        next.disabled = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 1;
    };
    const move = direction => {
        const card = strip.querySelector('.room-card');
        if (!card) return;
        const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
        strip.scrollBy({
            left: direction * (card.getBoundingClientRect().width + gap),
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        });
    };
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    strip.addEventListener('scroll', update, {passive: true});
    new ResizeObserver(update).observe(strip);
    update();
});

// "Рядом" places: 3 cards visible, arrows scroll by one card.
document.querySelectorAll('#nearby').forEach(section => {
    const strip = section.querySelector('.locations__grid--carousel');
    const previous = section.querySelector('.nearby__prev');
    const next = section.querySelector('.nearby__next');
    if (!strip || !previous || !next) return;
    const update = () => {
        previous.disabled = strip.scrollLeft <= 1;
        next.disabled = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 1;
    };
    const move = direction => {
        const card = strip.querySelector('.location-card');
        if (!card) return;
        const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
        strip.scrollBy({
            left: direction * (card.getBoundingClientRect().width + gap),
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        });
    };
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    strip.addEventListener('scroll', update, {passive: true});
    new ResizeObserver(update).observe(strip);
    update();
});

// "← Назад": go back in history when there is a previous page, otherwise follow the link.
document.querySelectorAll('[data-back]').forEach(link => link.addEventListener('click', event => {
    if (history.length > 1) {
        event.preventDefault();
        history.back();
    }
}));
