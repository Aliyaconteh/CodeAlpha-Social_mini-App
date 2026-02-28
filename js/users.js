const token = localStorage.getItem('token');
if (!token) window.location.href = 'index.html';

let allUsers = [];
let searchTimeout;

document.addEventListener('DOMContentLoaded', () => {
  loadUsers();

  document.getElementById('searchInput').addEventListener('input', event => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      filterUsers(event.target.value);
    }, 250);
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
  });
});

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function loadUsers() {
  const container = document.getElementById('usersGrid');
  container.innerHTML = '<div class="loading">Loading users...</div>';

  try {
    const res = await fetch(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      container.innerHTML = '<div class="no-users">Failed to load users</div>';
      return;
    }

    allUsers = await res.json();
    displayUsers(allUsers);
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div class="no-users">Error loading users</div>';
  }
}

function displayUsers(users) {
  const container = document.getElementById('usersGrid');

  if (!users.length) {
    container.innerHTML = '<div class="no-users">No users found</div>';
    return;
  }

  container.innerHTML = '';

  users.forEach(user => {
    const userCard = document.createElement('div');
    userCard.className = 'user-card';

    const avatarUrl = user.profile_picture
      ? `${API_URL.replace('/api', '')}${user.profile_picture}`
      : 'https://via.placeholder.com/84x84/ccd5e6/5f6f93?text=User';

    userCard.innerHTML = `
      <img src="${avatarUrl}" alt="${escapeHtml(user.username)}" class="user-avatar" onerror="this.src='https://via.placeholder.com/84x84/ccd5e6/5f6f93?text=User'">
      <div class="user-name">${escapeHtml(user.username)}</div>
      <div class="user-bio">${escapeHtml(user.bio || 'No bio yet')}</div>
      <div class="user-stats">
        <div class="stat-item">
          <div class="stat-number">${user.followers_count || 0}</div>
          <div>Followers</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">${user.following_count || 0}</div>
          <div>Following</div>
        </div>
      </div>
      <button class="follow-btn ${user.is_following ? 'following' : ''}" onclick="toggleFollow(${user.id}, this)">
        ${user.is_following ? 'Following' : 'Follow'}
      </button>
      <button class="follow-btn view-profile-btn" onclick="viewProfile(${user.id})">
        View Profile
      </button>
    `;

    container.appendChild(userCard);
  });
}

function filterUsers(searchTerm) {
  if (!searchTerm.trim()) {
    displayUsers(allUsers);
    return;
  }

  const filtered = allUsers.filter(user => user.username.toLowerCase().includes(searchTerm.toLowerCase()));
  displayUsers(filtered);
}

async function toggleFollow(userId, button) {
  try {
    const res = await fetch(`${API_URL}/users/${userId}/follow-user`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      alert('Failed to update follow status');
      return;
    }

    const data = await res.json();
    const user = allUsers.find(item => item.id === userId);

    if (data.action === 'follow') {
      button.textContent = 'Following';
      button.classList.add('following');
      if (user) {
        user.is_following = true;
        user.followers_count++;
      }
      return;
    }

    button.textContent = 'Follow';
    button.classList.remove('following');
    if (user) {
      user.is_following = false;
      user.followers_count--;
    }
  } catch (err) {
    console.error(err);
    alert('Error updating follow status');
  }
}

function viewProfile(userId) {
  window.location.href = `profile.html?id=${userId}`;
}
