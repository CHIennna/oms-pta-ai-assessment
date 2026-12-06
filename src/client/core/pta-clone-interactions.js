(() => {
  const tester = document.querySelector('#tester');
  const testerToggle = document.querySelector('#tester-toggle');
  const run = document.querySelector('#run-test');
  const collapse = document.querySelector('#overview-toggle');
  const app = document.querySelector('#pta-app');
  const account = document.querySelector('.account');

  const setTesterToggle = () => {
    const collapsed = tester.classList.contains('collapsed');
    testerToggle.title = collapsed ? '展开测试用例' : '收起测试用例';
    testerToggle.setAttribute('aria-label', testerToggle.title);
  };
  testerToggle.onclick = () => { tester.classList.toggle('collapsed'); setTesterToggle(); };
  run.addEventListener('click', () => { tester.classList.remove('collapsed'); tester.classList.add('expanded'); setTesterToggle(); });
  setTesterToggle();

  const setOverviewToggle = () => {
    const collapsed = app.classList.contains('overview-collapsed');
    collapse.classList.toggle('is-collapsed', collapsed);
    collapse.title = collapsed ? '展开题目总览' : '收起题目总览';
    collapse.setAttribute('aria-label', collapse.title);
  };
  collapse.onclick = () => { app.classList.toggle('overview-collapsed'); setOverviewToggle(); };
  setOverviewToggle();

  const menu = document.createElement('div');
  menu.className = 'account-menu';
  const admin = account.querySelector('.admin-button');
  admin.textContent='自定义设置';admin.hidden=false;admin.style.setProperty('display','block','important');
  account.querySelector('[aria-label="设置"]').onclick=()=>admin.click();
  const profileDialog = document.querySelector('#profile-dialog');
  const profileForm = document.querySelector('#profile-form');
  const profilePreview = document.querySelector('#profile-avatar-preview');
  const profileNote = document.querySelector('#profile-note');
  const profilePasswordState = document.querySelector('#profile-password-state');
  const profileLogout = document.querySelector('#profile-logout');
  const analysisPanel = document.querySelector('#profile-analysis-panel');
  const profileTabs = [...profileDialog.querySelectorAll('[data-profile-tab]')];
  let activeProfileTab = 'details';
  const analysis = window.OMS_PROGRESS_ANALYSIS.createLoader({
    request: endpoint => window.omsAuth.request(endpoint),
    user: () => window.omsAuth.user?.id,
    exams: () => [window.OMS_EXAM_DATA, ...(window.OMS_EXAM_ARCHIVE || []), ...(window.OMS_PRACTICE_EXAMS || [])]
      .filter(Boolean).map(exam => ({ ...exam, questions: (exam.questions || []).map(question => ({ ...question,
        difficulty: question.difficulty || question.difficultyEstimate || (typeof PROBLEM_DIFFICULTY !== 'undefined' ? PROBLEM_DIFFICULTY.get(String(question.id)) : '') })) })),
    paint: state => {
      analysisPanel.setAttribute('aria-busy', String(state.phase === 'loading'));
      if (state.phase === 'ready') analysisPanel.innerHTML = window.OMS_PROGRESS_ANALYSIS.render(state.model);
      else if (state.phase === 'loading') analysisPanel.innerHTML = '<p class="progress-empty" role="status">正在读取当前账号的作答记录…</p>';
      else if (state.phase === 'error') analysisPanel.innerHTML = '<p class="progress-empty" role="alert">进展数据加载失败，未将记录视为零。请稍后重试。</p><button type="button" data-progress-refresh>重新加载</button>';
      else if (state.phase === 'signedOut') analysisPanel.innerHTML = '<p class="progress-empty">请先登录后查看进展分析。</p>';
      else analysisPanel.replaceChildren();
    }
  });
  const showProfileTab = tab => {
    activeProfileTab = tab === 'analysis' ? 'analysis' : 'details';
    const showAnalysis = activeProfileTab === 'analysis';
    analysisPanel.hidden = !showAnalysis;
    document.querySelector('#profile-details-panel').hidden = showAnalysis;
    profileNote.hidden = showAnalysis;
    profileForm.querySelector('.form-actions').hidden = showAnalysis;
    profileTabs.forEach(button => {
      const selected = button.dataset.profileTab === activeProfileTab;
      button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
    });
    if (showAnalysis) analysis.load(); else analysis.clear();
  };
  profileTabs.forEach((button,index) => {
    button.addEventListener('click', () => showProfileTab(button.dataset.profileTab));
    button.addEventListener('keydown', event => {
      const next = event.key === 'ArrowRight' ? (index + 1) % profileTabs.length : event.key === 'ArrowLeft' ? (index + profileTabs.length - 1) % profileTabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? profileTabs.length - 1 : -1;
      if (next >= 0) { event.preventDefault(); profileTabs[next].focus(); showProfileTab(profileTabs[next].dataset.profileTab); }
    });
  });
  analysisPanel.addEventListener('click', event => {
    const refresh = event.target.closest('[data-progress-refresh]');
    if (refresh) { analysis.load(); return; }
    const question = event.target.closest('[data-progress-exam]');
    if (question && window.omsAuth.user && activateExam(question.dataset.progressExam, Number(question.dataset.progressIndex))) {
      profileDialog.close(); route('exam');
    }
  });
  profileDialog.addEventListener('close', () => analysis.clear());
  const accountName = account.querySelector(':scope > b');
  const defaults = { userId: '', username: '', nickname: '', avatar: '', email: '', phone: '' };
  let profile = { ...defaults, ...(window.omsAuth.user || {}) };
  let pendingAvatar = profile.avatar;
  const initials = () => String(profile.nickname || profile.username || 'U').trim().slice(0, 2).toUpperCase();
  const paintAvatar = (element, image, fallbackText) => {
    element.style.backgroundImage = image ? `url("${image}")` : '';
    element.classList.toggle('has-image', Boolean(image));
    element.textContent = image ? '' : fallbackText;
  };
  const applyProfile = () => {
    const displayName = profile.nickname || profile.username;
    if (accountName) accountName.textContent = displayName || '未登录';
    paintAvatar(account.querySelector('.avatar'), profile.avatar, initials());
    const portalButton = document.querySelector('[data-profile-open]');
    if (portalButton && window.omsAuth.user) {
      portalButton.querySelector('p b').textContent = profile.username;
      portalButton.querySelector('p small').textContent = profile.nickname || '本站账号';
      paintAvatar(portalButton.querySelector(':scope > span'), profile.avatar, initials());
    }
  };
  document.addEventListener('oms:auth-change', event => {
    analysis.clear();
    profile = { ...defaults, ...(event.detail || {}) }; pendingAvatar = profile.avatar;
    if (profileDialog.open && !event.detail) profileDialog.close();
    applyProfile();
    if (profileDialog.open && event.detail && activeProfileTab === 'analysis') analysis.load();
  });
  // Identity belongs to the server, not editable browser configuration.
  profileForm.elements.userId.readOnly = false;
  profileForm.elements.username.readOnly = false;
  profileForm.elements.password.minLength = 10;
  profileForm.elements.passwordConfirm.minLength = 10;
  const currentPasswordLabel = document.createElement('label');
  currentPasswordLabel.className = 'profile-password';
  currentPasswordLabel.innerHTML = '当前本站密码<input name="currentPassword" type="password" maxlength="128" autocomplete="current-password" placeholder="修改密码时填写">';
  profileForm.elements.password.closest('label').before(currentPasswordLabel);
  const fillProfileForm = () => {
    for (const key of ['userId', 'username', 'nickname', 'email', 'phone']) profileForm.elements[key].value = profile[key] || '';
    profileForm.elements.password.value = '';
    profileForm.elements.passwordConfirm.value = '';
    profileForm.elements.currentPassword.value = '';
    pendingAvatar = profile.avatar || '';
    paintAvatar(profilePreview, pendingAvatar, initials());
    profilePasswordState.textContent = '';
    profileNote.textContent = '';
  };
  const closeAccountMenu = () => { account.classList.remove('menu-open'); account.querySelector('.avatar').setAttribute('aria-expanded', 'false'); };
  const openProfile = async () => {
    closeAccountMenu();
    if (!await window.omsAuth.require('profile')) return;
    profile = { ...defaults, ...window.omsAuth.user };
    fillProfileForm(); showProfileTab('details'); if (!profileDialog.open) profileDialog.showModal();
  };
  const preferences = document.createElement('button'); preferences.type = 'button'; preferences.className = 'account-menu-item'; preferences.textContent = '个人中心'; preferences.addEventListener('click', openProfile);
  document.addEventListener('oms:open-profile', openProfile);
  const theme = document.createElement('button'); theme.type = 'button'; theme.className = 'account-menu-item';
  const setTheme = light => { app.classList.toggle('light-mode', light); profileDialog.classList.toggle('light-mode', light); theme.textContent = light ? '切换深色模式' : '切换浅色模式'; localStorage.setItem('oms-pta-theme', light ? 'light' : 'dark'); };
  setTheme(localStorage.getItem('oms-pta-theme') === 'light'); theme.addEventListener('click', () => setTheme(!app.classList.contains('light-mode')));
  menu.append(admin, preferences, theme);
  account.prepend(menu);
  const avatar = account.querySelector('.avatar');
  avatar.setAttribute('role', 'button'); avatar.tabIndex = 0; avatar.setAttribute('aria-expanded', 'false');
  const toggleAccountMenu = () => { if (!window.omsAuth.user) { window.omsAuth.require('profile').then(ok => { if (ok) openProfile(); }); return; } const open = account.classList.toggle('menu-open'); avatar.setAttribute('aria-expanded', String(open)); };
  avatar.addEventListener('click', toggleAccountMenu);
  avatar.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleAccountMenu(); } });
  document.addEventListener('click', event => { if (!account.contains(event.target)) { account.classList.remove('menu-open'); avatar.setAttribute('aria-expanded', 'false'); } });
  profileDialog.querySelector('.close').addEventListener('click', () => profileDialog.close());
  profileDialog.querySelector('.cancel').addEventListener('click', () => profileDialog.close());
  profileLogout.hidden=true;
  for(const key of ['password','passwordConfirm','currentPassword'])profileForm.elements[key].closest('label').hidden=true;
  profileLogout.addEventListener('click', () => { profileDialog.close(); closeAccountMenu(); window.omsAuth.logout(); });
  profileForm.elements.avatar.addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { profileNote.textContent = '请选择图片文件。'; return; }
    if (file.size > 1024 * 1024) { profileNote.textContent = '头像文件不能超过 1 MB。'; event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => { pendingAvatar = String(reader.result || ''); paintAvatar(profilePreview, pendingAvatar, initials()); profileNote.textContent = ''; };
    reader.onerror = () => { profileNote.textContent = '头像读取失败，请重新选择。'; };
    reader.readAsDataURL(file);
  });
  document.querySelector('#profile-avatar-remove').addEventListener('click', () => { pendingAvatar = ''; profileForm.elements.avatar.value = ''; paintAvatar(profilePreview, '', initials()); });
  profileForm.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(profileForm);
    const password = String(data.get('password') || '');
    const nickname = String(data.get('nickname') || '').trim();
    if (!nickname) { profileNote.textContent = '昵称不能为空。'; return; }
    if (password !== String(data.get('passwordConfirm') || '')) { profileNote.textContent = '两次输入的密码不一致。'; return; }
    if (password && password.length < 10) { profileNote.textContent = '新密码至少需要 10 个字符。'; return; }
    if (password && !data.get('currentPassword')) { profileNote.textContent = '修改密码需要输入当前本站密码。'; return; }
    const save = profileForm.querySelector('.save');
    save.disabled = true;
    profileNote.textContent = '正在保存…';
    try {
      const session = await window.omsAuth.request('/api/auth/profile', { nickname, username:String(data.get('username')||'').trim(), userId:String(data.get('userId')||'').trim(), avatar: pendingAvatar, email: String(data.get('email') || '').trim(), phone: String(data.get('phone') || '').trim(), password, passwordConfirm: String(data.get('passwordConfirm') || ''), currentPassword: String(data.get('currentPassword') || '') });
      window.omsAuth.update(session);
      for (const key of ['password', 'passwordConfirm', 'currentPassword']) profileForm.elements[key].value = '';
      profileDialog.close();
      if (document.querySelector('#pta-app').classList.contains('portal-mode')) route(activeRoute, true);
    } catch (error) { profileNote.textContent = error.message || '个人资料保存失败。'; if (error.status === 401) { profileDialog.close(); window.omsAuth.require('profile'); } }
    finally { save.disabled = false; }
  });
  applyProfile();
})();
