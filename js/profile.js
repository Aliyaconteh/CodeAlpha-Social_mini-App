const token = localStorage.getItem('token');
if (!token) window.location.href = 'index.html';

// Get user ID from URL (if any)
const urlParams = new URLSearchParams(window.location.search);
const profileUserId = urlParams.get('id');

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  window.location.href = 'index.html';
});

document.addEventListener('DOMContentLoaded', async () => {
  const loggedInUser = await getLoggedInUser();
  if (!loggedInUser) return;

  let userToView;
  if (profileUserId && profileUserId !== loggedInUser.id.toString()) {
    // Viewing someone else's profile
    userToView = await loadProfile(profileUserId);
    document.getElementById('editProfileBtn').style.display = 'none';
  } else {
    // Viewing own profile
    userToView = await loadProfile();
    document.getElementById('editProfileBtn').style.display = 'block';
    setupEditProfile();
  }

  if (userToView) loadUserPosts(userToView.id, loggedInUser.id);
});

// Fetch logged-in user info to know their ID
async function getLoggedInUser() {
  try {
    const res = await fetch(`${API_URL}/users/profile`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  } catch (err) {
    console.error(err);
    return null;
  }
}

// Load profile data (own or another user)
async function loadProfile(userId) {
  try {
    const url = userId ? `${API_URL}/users/${userId}` : `${API_URL}/users/profile`;
    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const user = await res.json();

    document.getElementById('profileName').textContent = user.username;
    document.getElementById('profileBio').textContent = user.bio || 'No bio yet.';
    document.getElementById('followersCount').textContent = user.followers || 0;
    document.getElementById('followingCount').textContent = user.following || 0;

    if (user.profile_picture) {
      document.getElementById('profileAvatar').src = `${API_URL.replace('/api', '')}${user.profile_picture}`;
    }
    return user;
  } catch (err) {
    console.error(err);
    return null;
  }
}

// Load posts for the profile
async function loadUserPosts(userId) {
  const container = document.getElementById('profileGrid');
  container.innerHTML = '<div class="loading">Loading posts...</div>';

  try {
    const res = await fetch(`${API_URL}/posts?user_id=${userId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const posts = await res.json();

    document.getElementById('postsCount').textContent = posts.length;
    container.innerHTML = '';

    if (posts.length === 0) {
      container.innerHTML = '<div style="grid-column: span 3; text-align:center; padding:40px; color: var(--text-secondary);">No posts yet.</div>';
      return;
    }

    for (const post of posts) {
      if (post.media_url) {
        const div = document.createElement('div');
        div.className = 'grid-item';
        div.innerHTML = `<img src="${API_URL.replace('/api', '')}${post.media_url}" alt="Post">`;
        container.appendChild(div);
      }
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div style="grid-column: span 3; text-align:center; padding:40px; color: var(--text-secondary);">Error loading posts.</div>';
  }
}

// Edit profile setup (same as before)
function setupEditProfile() {
  const modal = document.getElementById('editProfileModal');
  const editBtn = document.getElementById('editProfileBtn');
  const cancelBtn = document.getElementById('cancelEdit');
  const saveBtn = document.getElementById('saveEdit');
  const fileInput = document.getElementById('editProfilePicture');
  const preview = document.getElementById('editProfilePreview');
  const placeholder = document.getElementById('editProfilePlaceholder');

  editBtn.addEventListener('click', () => {
    const name = document.getElementById('profileName').textContent;
    const bio = document.getElementById('profileBio').textContent;
    const currentAvatar = document.getElementById('profileAvatar').src;

    document.getElementById('editUsername').value = name;
    document.getElementById('editBio').value = bio === 'No bio yet.' ? '' : bio;

    fileInput.value = '';
    if (currentAvatar && !currentAvatar.includes('default')) {
      preview.src = currentAvatar;
      preview.style.display = 'block';
      placeholder.style.display = 'none';
    } else {
      preview.style.display = 'none';
      placeholder.style.display = 'flex';
    }

    modal.classList.add('show');
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        preview.src = e.target.result;
        preview.style.display = 'block';
        placeholder.style.display = 'none';
      };
      reader.readAsDataURL(file);
    }
  });

  cancelBtn.addEventListener('click', () => modal.classList.remove('show'));

  saveBtn.addEventListener('click', async () => {
    const username = document.getElementById('editUsername').value.trim();
    const bio = document.getElementById('editBio').value.trim();
    const profilePicture = document.getElementById('editProfilePicture').files[0];

    if (!username) {
      alert('Username is required');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('username', username);
      formData.append('bio', bio);
      if (profilePicture) formData.append('profilePicture', profilePicture);

      const res = await fetch(`${API_URL}/users/profile`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        document.getElementById('profileName').textContent = username;
        document.getElementById('profileBio').textContent = bio || 'No bio yet.';
        if (profilePicture) {
          const reader = new FileReader();
          reader.onload = (e) => {
            document.getElementById('profileAvatar').src = e.target.result;
          };
          reader.readAsDataURL(profilePicture);
        }
        modal.classList.remove('show');
        loadProfile();
      } else alert('Failed to update profile');
    } catch (err) {
      console.error(err);
      alert('Error updating profile');
    }
  });
}
