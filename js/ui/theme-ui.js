(function() {
  const THEME_SECTIONS = [
    {
      category: "Nature & Art",
      variants: [
        { id: "forest", name: "Forest", darkKey: "forestdark", lightKey: "forestlight" },
        { id: "ocean", name: "Ocean", darkKey: "oceandark", lightKey: "oceanlight" },
        { id: "sakura", name: "Sakura Bloom", darkKey: "sakuradark", lightKey: "sakuralight" },
        { id: "autumn", name: "Autumn Maple", darkKey: "autumndark", lightKey: "autumnlight" },
        { id: "ukiyoe", name: "Ukiyo-e", fixedKey: "ukiyoe", badgeType: "wood" }
      ]
    },
    {
      category: "Space & Cosmos",
      variants: [
        { id: "nebula", name: "Stellar Nebula", darkKey: "nebuladark", lightKey: "nebulalight" },
        { id: "supernova", name: "Supernova", darkKey: "supernovadark", lightKey: "supernovalight" }
      ]
    },
    {
      category: "Retro & Hardware",
      variants: [
        { id: "retro", name: "Retro Keeb", darkKey: "retrodark", lightKey: "retrolight" },
        { id: "dmg", name: "DMG 1989", darkKey: "dmgdark", lightKey: "dmglight" },
        { id: "terminal", name: "Terminal", darkKey: "terminaldark", lightKey: "terminallight" },
        { id: "synthwave", name: "Synthwave", darkKey: "synthwavedark", lightKey: "synthwavelight" }
      ]
    },
    {
      category: "Cyber & Tech",
      variants: [
        { id: "cyberpunk", name: "Cyberpunk", darkKey: "cyberpunkdark", lightKey: "cyberpunklight" },
        { id: "blueprint", name: "Blueprint", darkKey: "blueprintdark", lightKey: "blueprintlight" },
        { id: "frutiger", name: "Frutiger Aero", darkKey: "frutigerdark", lightKey: "frutigerlight" },
        { id: "vectorheart", name: "Vectorheart", darkKey: "vectorheartdark", lightKey: "vectorheartlight" },
        { id: "vectorstrike", name: "Vectorstrike", darkKey: "vectorstrikedark", lightKey: "vectorstrikelight" },
        { id: "neon", name: "Neon Glow", darkKey: "neondark", lightKey: "neonlight" }
      ]
    },
    {
      category: "Aesthetic & Minimal",
      variants: [
        { id: "pastel", name: "Pastel Rainbow", darkKey: "pasteldark", lightKey: "pastellight" },
        { id: "pastelpink", name: "Pastel Pink", darkKey: "pastelpinkdark", lightKey: "pastelpinklight" },
        { id: "nordic", name: "Nordic Frost", darkKey: "nordicdark", lightKey: "nordiclight" },
        { id: "classic", name: "Classic Sand", darkKey: "classicdark", lightKey: "classiclight" },
        { id: "void", name: "The Void", darkKey: "void" }
      ]
    }
  ];

  const THEMES = {};
  THEME_SECTIONS.forEach(s => {
    s.variants.forEach(v => {
      if (v.darkKey) THEMES[v.darkKey] = { name: `${v.name} (Dark)`, variant: v, mode: "dark" };
      if (v.lightKey) THEMES[v.lightKey] = { name: `${v.name} (Light)`, variant: v, mode: "light" };
      if (v.fixedKey) THEMES[v.fixedKey] = { name: v.name, variant: v, mode: "fixed" };
    });
  });

  const MOON_ICON = `<svg aria-hidden="true" focusable="false" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  const SUN_ICON = `<svg aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
  const WOOD_ICON = `<svg aria-hidden="true" focusable="false" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path></svg>`;

  class ThemeUI {
    constructor(parentUI) {
      this.parent = parentUI;
      this.currentTheme = "neondark";
      const savedMode = window.storage ? window.storage.getThemeMode() : null;
      this.preferredMode = (savedMode === "light" || savedMode === "dark") ? savedMode : "dark";
      this.onThemeChange = null;

      this.themeTriggerBtn = document.getElementById('theme-dropdown-btn');
      this.themeDropdownWrapper = document.getElementById('theme-dropdown-wrapper');
      this.themeDropdownList = document.getElementById('theme-dropdown-list');
      this.themeCurrentLbl = document.getElementById('theme-current-lbl');

      this.setupEvents();
      this.buildDropdown();
    }

    isOpen() {
      return !!(this.themeDropdownWrapper && this.themeDropdownWrapper.classList.contains('active'));
    }

    setDropdownOpen(isOpen) {
      if (!this.themeDropdownWrapper) return;
      this.themeDropdownWrapper.classList.toggle('active', isOpen);
      if (this.themeTriggerBtn) {
        this.themeTriggerBtn.setAttribute('aria-expanded', String(isOpen));
      }
    }

    closeDropdown(restoreFocus = false) {
      this.setDropdownOpen(false);
      if (restoreFocus && this.themeTriggerBtn) {
        this.themeTriggerBtn.focus();
      }
    }

    focusOptionAt(index) {
      if (!this.themeDropdownList) return;
      const items = Array.from(this.themeDropdownList.querySelectorAll('.dropdown-item'));
      if (items.length === 0) return;
      const wrapped = ((index % items.length) + items.length) % items.length;
      items[wrapped].focus();
    }

    setupEvents() {
      if (this.themeTriggerBtn) {
        this.themeTriggerBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.themeDropdownList && this.themeDropdownList.children.length === 0) {
            this.buildDropdown();
          }
          this.setDropdownOpen(!this.isOpen());
        });

        this.themeTriggerBtn.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            if (this.themeDropdownList && this.themeDropdownList.children.length === 0) {
              this.buildDropdown();
            }
            if (!this.isOpen()) this.setDropdownOpen(true);
            const items = Array.from(this.themeDropdownList.querySelectorAll('.dropdown-item'));
            const selectedIdx = items.findIndex(el => el.classList.contains('selected'));
            if (selectedIdx !== -1) this.focusOptionAt(selectedIdx);
            else this.focusOptionAt(e.key === 'ArrowUp' ? items.length - 1 : 0);
          }
        });
      }

      if (this.themeDropdownList) {
        this.themeDropdownList.addEventListener('keydown', (e) => {
          const items = Array.from(this.themeDropdownList.querySelectorAll('.dropdown-item'));
          if (items.length === 0) return;
          const currentItem = e.target.closest('.dropdown-item');
          const currentIdx = currentItem ? items.indexOf(currentItem) : -1;

          if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.stopPropagation();
            this.focusOptionAt(currentIdx === -1 ? 0 : currentIdx + 1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            this.focusOptionAt(currentIdx === -1 ? items.length - 1 : currentIdx - 1);
          } else if (e.key === 'Home') {
            e.preventDefault();
            e.stopPropagation();
            this.focusOptionAt(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            e.stopPropagation();
            this.focusOptionAt(items.length - 1);
          }
        });
      }

      document.addEventListener('pointerdown', (e) => {
        if (this.themeDropdownWrapper && !this.themeDropdownWrapper.contains(e.target)) {
          this.setDropdownOpen(false);
        }
      });
    }

    buildDropdown(onSelect) {
      if (onSelect) this.onThemeChange = onSelect;
      if (!this.themeDropdownList) return;
      this.themeDropdownList.replaceChildren();

      THEME_SECTIONS.forEach(section => {
        const header = document.createElement('div');
        header.className = "dropdown-section-header";
        header.setAttribute('role', 'presentation');
        header.textContent = section.category;
        this.themeDropdownList.appendChild(header);

        section.variants.forEach(variant => {
          const isSelected = this.currentTheme === variant.darkKey || this.currentTheme === variant.lightKey || this.currentTheme === variant.fixedKey;
          const currentMode = this.currentTheme === variant.lightKey ? "light" : "dark";

          const item = document.createElement('div');
          item.className = "dropdown-item" + (isSelected ? " selected" : "");
          item.setAttribute('role', 'option');
          item.setAttribute('aria-selected', String(isSelected));
          item.setAttribute('tabindex', '0');
          item.dataset.variantId = variant.id;

          const meta = document.createElement('div');
          meta.className = "theme-item-meta";

          const nameSpan = document.createElement('span');
          nameSpan.className = "theme-name-text";
          nameSpan.textContent = variant.name;
          meta.appendChild(nameSpan);

          if (variant.darkKey && variant.lightKey) {
            const rowMode = isSelected ? currentMode : this.preferredMode;
            const toggle = document.createElement('div');
            toggle.className = "theme-mode-toggle";
            toggle.setAttribute('data-mode', rowMode);
            toggle.innerHTML = `
              <div class="mode-toggle-slider"></div>
              <button type="button" class="mode-toggle-btn mode-btn-dark" aria-label="${variant.name} Dark Mode" aria-pressed="${rowMode === 'dark'}">${MOON_ICON}</button>
              <button type="button" class="mode-toggle-btn mode-btn-light" aria-label="${variant.name} Light Mode" aria-pressed="${rowMode === 'light'}">${SUN_ICON}</button>
            `;

            toggle.querySelector('.mode-btn-dark').addEventListener('click', (e) => {
              e.stopPropagation();
              this.setPreferredMode("dark");
              this.setTheme(variant.darkKey);
            });

            toggle.querySelector('.mode-btn-light').addEventListener('click', (e) => {
              e.stopPropagation();
              this.setPreferredMode("light");
              this.setTheme(variant.lightKey);
            });

            toggle.addEventListener('click', (e) => {
              e.stopPropagation();
              const nextMode = (rowMode === "light") ? "dark" : "light";
              this.setPreferredMode(nextMode);
              this.setTheme(nextMode === "light" ? variant.lightKey : variant.darkKey);
            });

            meta.appendChild(toggle);
          } else {
            const fixedBadge = document.createElement('div');
            fixedBadge.className = "theme-fixed-badge";
            fixedBadge.setAttribute('aria-hidden', 'true');
            fixedBadge.innerHTML = variant.badgeType === "wood" ? WOOD_ICON : (variant.darkKey ? MOON_ICON : SUN_ICON);
            meta.appendChild(fixedBadge);
          }

          const radio = document.createElement('div');
          radio.className = "radio-indicator";
          radio.setAttribute('aria-hidden', 'true');

          item.appendChild(meta);
          item.appendChild(radio);

          const selectVariant = () => {
            const targetKey = variant.fixedKey || (
              this.preferredMode === "light"
                ? (variant.lightKey || variant.darkKey)
                : (variant.darkKey || variant.lightKey)
            );
            this.setTheme(targetKey);
          };

          item.addEventListener('click', (e) => {
            e.stopPropagation();
            selectVariant();
          });

          item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              selectVariant();
              const nextItem = this.themeDropdownList.querySelector(`.dropdown-item[data-variant-id="${variant.id}"]`);
              if (nextItem) nextItem.focus();
            }
          });

          this.themeDropdownList.appendChild(item);
        });
      });
    }

    setPreferredMode(mode) {
      this.preferredMode = (mode === "light") ? "light" : "dark";
      if (window.storage) window.storage.setThemeMode(this.preferredMode);
    }

    setTheme(themeKey, onSelect) {
      if (onSelect) this.onThemeChange = onSelect;
      if (!THEMES[themeKey]) themeKey = "neondark";
      const info = THEMES[themeKey];
      if (window.storage && !window.storage.getThemeMode() && info.variant.darkKey && info.variant.lightKey) {
        this.preferredMode = info.mode;
      }
      this.currentTheme = themeKey;
      if (this.themeCurrentLbl) this.themeCurrentLbl.textContent = info.name;
      document.documentElement.setAttribute('data-theme', themeKey);
      document.body.setAttribute('data-theme', themeKey);
      document.documentElement.style.colorScheme = (info.mode === 'light' || themeKey === 'ukiyoe') ? 'light' : 'dark';
      if (window.gameEngine && typeof window.gameEngine.invalidateParticleColors === 'function') {
        window.gameEngine.invalidateParticleColors();
      }
      this.buildDropdown();
      if (this.onThemeChange) this.onThemeChange(themeKey);
    }
  }

  window.ThemeUI = ThemeUI;
})();