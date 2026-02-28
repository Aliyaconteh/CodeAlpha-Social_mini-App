const token = localStorage.getItem('token');
if (!token) window.location.href = 'index.html';

let currentUser = null;
let currentChatUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  await fetchUserProfile();
  loadConversations();
  setupLogout();
});

async function fetchUserProfile() {
  try {
    const res = await fetch(`${API_URL}/users/profile`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) currentUser = await res.json();
  } catch (err) {
    console.error(err);
  }
}

async function loadConversations() {
  try {
    const res = await fetch(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    const users = await res.json();
    const container = document.getElementById('conversations');
    container.innerHTML = '';

    users.forEach(user => {
      const div = document.createElement('div');
      div.className = 'conversation-item';
      div.dataset.userId = user.id;
      div.textContent = user.username;
      div.onclick = () => openChat(user.id, user.username);
      container.appendChild(div);
    });
  } catch (err) {
    console.error(err);
  }
}

async function openChat(userId, username) {
  currentChatUser = { id: userId, username };

  document.getElementById('chatHeader').textContent = username;
  document.getElementById('chatMessages').innerHTML = `<div class="empty-state">Loading messages with ${username}...</div>`;

  document.querySelectorAll('.conversation-item').forEach(item => {
    item.classList.toggle('active', Number(item.dataset.userId) === Number(userId));
  });

  await loadMessages(userId);
}

async function loadMessages(userId) {
  try {
    const res = await fetch(`${API_URL}/messages/${userId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    const messages = await res.json();
    const container = document.getElementById('chatMessages');
    container.innerHTML = '';

    if (!messages.length) {
      container.innerHTML = '<div class="empty-state">No messages yet. Say hello.</div>';
      return;
    }

    messages.forEach(message => {
      const div = document.createElement('div');
      const isOwn = message.sender_id === getCurrentUserId();
      div.className = `message ${isOwn ? 'sent' : 'received'}`;
      div.innerHTML = `
        <div>${message.content}</div>
        <div class="message-reactions">
          <button class="reaction-btn" onclick="reactToMessage(${message.id}, 'like')">Like ${message.like_count}</button>
          <button class="reaction-btn" onclick="reactToMessage(${message.id}, 'hate')">Dislike ${message.hate_count}</button>
        </div>
      `;
      container.appendChild(div);
    });

    container.scrollTop = container.scrollHeight;
  } catch (err) {
    console.error(err);
  }
}

async function sendMessage() {
  const input = document.getElementById('messageInput');
  const content = input.value.trim();
  if (!content || !currentChatUser) return;

  try {
    const res = await fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ receiver_id: currentChatUser.id, content })
    });

    if (res.ok) {
      input.value = '';
      loadMessages(currentChatUser.id);
    }
  } catch (err) {
    console.error(err);
  }
}

async function reactToMessage(messageId, reactionType) {
  try {
    const res = await fetch(`${API_URL}/messages/${messageId}/react`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ reaction_type: reactionType })
    });

    if (res.ok && currentChatUser) {
      loadMessages(currentChatUser.id);
    }
  } catch (err) {
    console.error(err);
  }
}

function handleKeyPress(event) {
  if (event.key === 'Enter') {
    sendMessage();
  }
}

function getCurrentUserId() {
  return currentUser ? currentUser.id : null;
}

function setupLogout() {
  document.getElementById('logoutBtn').onclick = () => {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
  };
}
