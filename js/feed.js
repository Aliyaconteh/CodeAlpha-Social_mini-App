const token = localStorage.getItem('token');
if (!token) window.location.href = 'index.html';

let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  await fetchUserProfile();
  loadPosts();
  setupModal();
  setupLogout();
});

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLikeText(likeCount, likedByUsers, isLiked) {
  if (likeCount === 0) return '';

  const likedUsers = likedByUsers ? likedByUsers.split(',') : [];
  const currentUserLiked = isLiked ? 'You' : null;

  if (currentUserLiked && likeCount === 1) {
    return 'Liked by <strong>You</strong>';
  }

  if (currentUserLiked) {
    if (likedUsers.length > 0) {
      return `Liked by <strong>You</strong> and <strong>${escapeHtml(likedUsers[0])}</strong>${likeCount > 2 ? ` and ${likeCount - 2} others` : likeCount > 1 ? ' and 1 other' : ''}`;
    }
    return `Liked by <strong>You</strong> and ${likeCount - 1} others`;
  }

  if (likedUsers.length === 1) {
    return `Liked by <strong>${escapeHtml(likedUsers[0])}</strong>`;
  }

  if (likedUsers.length >= 2) {
    return `Liked by <strong>${escapeHtml(likedUsers[0])}</strong> and <strong>${escapeHtml(likedUsers[1])}</strong>${likeCount > 2 ? ` and ${likeCount - 2} others` : ''}`;
  }

  return `${likeCount} likes`;
}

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

async function loadPosts() {
  const container = document.getElementById('feedPosts');
  container.innerHTML = '<div class="loading">Loading posts...</div>';

  try {
    const res = await fetch(`${API_URL}/posts`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const posts = await res.json();
    container.innerHTML = '';

    if (!posts.length) {
      container.innerHTML = '<div class="empty-state">No posts yet. Be the first to share something.</div>';
      return;
    }

    for (const post of posts) {
      const div = document.createElement('div');
      div.className = 'post-card';

      const isOwner = currentUser && post.user_id === currentUser.id;
      const deleteBtn = isOwner
        ? `<span class="material-icons post-action-btn" title="Delete post" onclick="window.deletePost(${post.id})">delete</span>`
        : '';

      const username = escapeHtml(post.username || 'User');
      const profilePicture = post.profile_picture
        ? `${API_URL.replace('/api', '')}${post.profile_picture}`
        : null;
      const content = escapeHtml(post.content || '');

      div.innerHTML = `
        <div class="post-header">
          <div class="post-user">
            ${profilePicture
              ? `<img class="user-avatar" src="${profilePicture}" alt="${username} avatar">`
              : '<div class="user-avatar"></div>'}
            <span>${username}</span>
          </div>
          ${deleteBtn}
        </div>
        <div class="post-image-container">
          ${post.media_type === 'image' || post.media_url
            ? `<img src="${API_URL.replace('/api', '')}${post.media_url}" class="post-image" alt="Post content">`
            : `<div class="empty-state">${content}</div>`}
        </div>
        <div class="post-actions">
          <span class="material-icons post-action-btn like-btn ${post.is_liked ? 'liked' : ''}" onclick="window.likePost(${post.id})" id="like-${post.id}">${post.is_liked ? 'favorite' : 'favorite_border'}</span>
          <span class="material-icons post-action-btn hate-btn ${post.is_hated ? 'hated' : ''}" onclick="window.hatePost(${post.id})" id="hate-${post.id}">${post.is_hated ? 'thumb_down' : 'thumb_down_off_alt'}</span>
          <span class="material-icons post-action-btn" onclick="window.toggleComments(${post.id})" id="comment-btn-${post.id}">mode_comment</span>
          <span id="comment-count-${post.id}" class="helper-text">0</span>
        </div>
        <div class="post-likes"><span id="like-text-${post.id}">${getLikeText(post.like_count, post.liked_by_users, post.is_liked)}</span></div>
        <div class="post-hates"><span id="hate-text-${post.id}">${post.hate_count} hates</span></div>
        <div class="post-caption"><strong>${username}</strong> ${content}</div>
        <div class="post-time">${new Date(post.created_at).toLocaleDateString()}</div>

        <div id="comments-${post.id}" class="post-comments" style="display:none;"></div>

        <div class="comment-composer">
          <input type="text" class="comment-input" id="comment-input-${post.id}" placeholder="Add a comment...">
          <button class="text-btn" onclick="window.postComment(${post.id})">Post</button>
        </div>
      `;

      container.appendChild(div);
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div class="empty-state">Error loading feed.</div>';
  }
}

window.deletePost = async id => {
  if (!confirm('Delete this post?')) return;

  try {
    const res = await fetch(`${API_URL}/posts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.ok) loadPosts();
  } catch (err) {
    console.error(err);
  }
};

window.likePost = async id => {
  try {
    const res = await fetch(`${API_URL}/posts/${id}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.ok) {
      await updatePostLikeInfo(id);
    } else {
      alert('Failed to like post');
    }
  } catch (err) {
    console.error(err);
    alert('Error liking post');
  }
};

window.hatePost = async id => {
  try {
    const res = await fetch(`${API_URL}/posts/${id}/hate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.ok) {
      await updatePostLikeInfo(id);
    } else {
      alert('Failed to hate post');
    }
  } catch (err) {
    console.error(err);
    alert('Error hating post');
  }
};

async function updatePostLikeInfo(postId) {
  try {
    const res = await fetch(`${API_URL}/posts/${postId}/like-info`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) return;

    const likeInfo = await res.json();
    const likeTextElement = document.getElementById(`like-text-${postId}`);
    const likeButton = document.getElementById(`like-${postId}`);
    const hateTextElement = document.getElementById(`hate-text-${postId}`);
    const hateButton = document.getElementById(`hate-${postId}`);

    if (likeTextElement) {
      likeTextElement.innerHTML = getLikeText(likeInfo.like_count, likeInfo.liked_by_users, likeInfo.is_liked);
    }

    if (hateTextElement) {
      hateTextElement.textContent = `${likeInfo.hate_count} hates`;
    }

    if (likeButton) {
      likeButton.textContent = likeInfo.is_liked ? 'favorite' : 'favorite_border';
      likeButton.classList.toggle('liked', !!likeInfo.is_liked);
    }

    if (hateButton) {
      hateButton.textContent = likeInfo.is_hated ? 'thumb_down' : 'thumb_down_off_alt';
      hateButton.classList.toggle('hated', !!likeInfo.is_hated);
    }
  } catch (err) {
    console.error(err);
    loadPosts();
  }
}

window.toggleComments = async postId => {
  const commentsContainer = document.getElementById(`comments-${postId}`);
  const commentBtn = document.getElementById(`comment-btn-${postId}`);
  const isVisible = commentsContainer.style.display !== 'none';

  if (isVisible) {
    commentsContainer.style.display = 'none';
    commentBtn.classList.remove('active');
    return;
  }

  commentsContainer.style.display = 'block';
  commentBtn.classList.add('active');
  await loadComments(postId);
};

window.postComment = async id => {
  const input = document.getElementById(`comment-input-${id}`);
  const value = input.value.trim();
  if (!value) return;

  try {
    const res = await fetch(`${API_URL}/posts/${id}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ content: value })
    });

    if (res.ok) {
      input.value = '';
      loadComments(id);
    }
  } catch (err) {
    console.error(err);
  }
};

async function loadComments(postId) {
  try {
    const res = await fetch(`${API_URL}/posts/${postId}/comments`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const comments = await res.json();

    const commentsContainer = document.getElementById(`comments-${postId}`);
    const commentCount = document.getElementById(`comment-count-${postId}`);

    commentCount.textContent = comments.length;
    commentsContainer.innerHTML = '';

    for (const comment of comments) {
      commentsContainer.appendChild(createCommentElement(comment, postId));
    }
  } catch (err) {
    console.error('Error loading comments:', err);
  }
}

function createCommentElement(comment, postId, isReply = false) {
  const commentDiv = document.createElement('div');
  commentDiv.className = 'comment-item';
  if (isReply) {
    commentDiv.style.marginLeft = '18px';
  }

  commentDiv.innerHTML = `
    <div style="display:flex; align-items:flex-start; gap:8px;">
      <strong>${escapeHtml(comment.username)}</strong>
      <span style="flex:1;">${escapeHtml(comment.content)}</span>
      <button class="text-btn" onclick="showReplyForm(${comment.id})">Reply</button>
    </div>
    <div id="reply-form-${comment.id}" style="display:none; margin-top:8px;">
      <div style="display:flex; gap:8px; align-items:center;">
        <input type="text" id="reply-input-${comment.id}" placeholder="Write a reply...">
        <button class="btn" style="padding:8px 12px;" onclick="postReply(${comment.id}, ${postId})">Reply</button>
        <button class="edit-btn" onclick="hideReplyForm(${comment.id})">Cancel</button>
      </div>
    </div>
  `;

  if (comment.replies?.length) {
    const repliesContainer = document.createElement('div');
    repliesContainer.style.marginTop = '8px';

    for (const reply of comment.replies) {
      repliesContainer.appendChild(createCommentElement(reply, postId, true));
    }

    commentDiv.appendChild(repliesContainer);
  }

  return commentDiv;
}

window.showReplyForm = commentId => {
  const form = document.getElementById(`reply-form-${commentId}`);
  form.style.display = 'block';
  document.getElementById(`reply-input-${commentId}`).focus();
};

window.hideReplyForm = commentId => {
  const form = document.getElementById(`reply-form-${commentId}`);
  form.style.display = 'none';
  document.getElementById(`reply-input-${commentId}`).value = '';
};

window.postReply = async (commentId, postId) => {
  const input = document.getElementById(`reply-input-${commentId}`);
  const value = input.value.trim();
  if (!value) return;

  try {
    const res = await fetch(`${API_URL}/posts/${postId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ content: value, parent_id: commentId })
    });

    if (res.ok) {
      input.value = '';
      hideReplyForm(commentId);
      loadComments(postId);
    }
  } catch (err) {
    console.error(err);
  }
};

function setupModal() {
  const modal = document.getElementById('postModal');
  const openBtn = document.getElementById('openPostModal');
  const closeBtn = document.getElementById('closePostModal');

  openBtn.onclick = () => {
    modal.classList.add('show');
    modal.style.display = 'flex';
  };

  closeBtn.onclick = () => {
    modal.classList.remove('show');
    modal.style.display = 'none';
  };

  const fileInput = document.getElementById('fileInput');
  const preview = document.getElementById('imagePreview');
  const previewContainer = document.getElementById('previewContainer');
  const dropZone = document.getElementById('dropZone');

  dropZone.addEventListener('dragover', event => {
    event.preventDefault();
    dropZone.style.borderColor = 'var(--primary)';
    dropZone.style.backgroundColor = '#f2f7ff';
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.style.borderColor = '';
    dropZone.style.backgroundColor = '';
  });

  dropZone.addEventListener('drop', event => {
    event.preventDefault();
    dropZone.style.borderColor = '';
    dropZone.style.backgroundColor = '';

    const files = event.dataTransfer.files;
    if (files.length) {
      fileInput.files = files;
      handleFileSelect(files[0]);
    }
  });

  fileInput.onchange = () => {
    if (fileInput.files[0]) {
      handleFileSelect(fileInput.files[0]);
    }
  };

  function handleFileSelect(file) {
    preview.src = URL.createObjectURL(file);
    previewContainer.style.display = 'block';
    dropZone.style.display = 'none';
  }

  document.getElementById('submitPost').onclick = async () => {
    const caption = document.getElementById('postCaption').value;
    const file = fileInput.files[0];

    if (!file && !caption.trim()) {
      alert('Please select an image or write a caption.');
      return;
    }

    const formData = new FormData();
    formData.append('content', caption);
    if (file) formData.append('image', file);

    try {
      const res = await fetch(`${API_URL}/posts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (!res.ok) {
        alert('Failed to create post');
        return;
      }

      modal.classList.remove('show');
      modal.style.display = 'none';
      resetModal();
      loadPosts();
    } catch (err) {
      console.error(err);
      alert('Error creating post');
    }
  };

  function resetModal() {
    fileInput.value = '';
    document.getElementById('postCaption').value = '';
    previewContainer.style.display = 'none';
    dropZone.style.display = 'block';
    dropZone.style.borderColor = '';
    dropZone.style.backgroundColor = '';
  }
}

function setupLogout() {
  document.getElementById('logoutBtn').onclick = () => {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
  };
}
