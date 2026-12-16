import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import { auth, db } from "./config.js";

// Dashboard elements
const userName = document.getElementById("userName");
const userEmail = document.getElementById("userEmail");
const logoutBtn = document.getElementById("logoutBtn");

// Todo elements
const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const todoList = document.getElementById("todoList");
const addTodoBtn = document.getElementById("addTodoBtn");

const totalCount = document.getElementById("totalCount");
const completedCount = document.getElementById("completedCount");
const pendingCount = document.getElementById("pendingCount");

// Edit state
let editingTodoId = null;

// Create Cancel button dynamically
const cancelEditBtn = document.createElement("button");
cancelEditBtn.type = "button";
cancelEditBtn.className = "cancel-edit-btn";
cancelEditBtn.textContent = "Cancel";
cancelEditBtn.hidden = true;

if (todoForm) {
  todoForm.appendChild(cancelEditBtn);
}

// Reset edit mode
function resetEditMode() {
  editingTodoId = null;
  todoInput.value = "";

  addTodoBtn.innerHTML = "<span>+</span> Add";
  cancelEditBtn.hidden = true;
}

// Authentication check
onAuthStateChanged(auth, (user) => {
  if (user) {
    loadTodos(user.uid);

    if (userName) {
      userName.textContent = `Hello, ${user.displayName || "User"}!`;
    }

    if (userEmail) {
      userEmail.textContent = user.email;
    }
  } else {
    if (userName || userEmail || logoutBtn) {
      window.location.replace("login.html");
    }
  }
});

// Logout
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.replace("index.html");
    } catch (error) {
      console.error("Logout failed:", error.message);
    }
  });
}

// Add or Update Todo
if (todoForm) {
  todoForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const todoText = todoInput.value.trim();

    if (!todoText) return;

    const user = auth.currentUser;

    if (!user) {
      alert("User is not logged in");
      return;
    }

    try {
      if (editingTodoId) {
        // Update existing Todo
        await updateDoc(doc(db, "users", user.uid, "todos", editingTodoId), {
          title: todoText,
        });

        resetEditMode();
      } else {
        // Add new Todo
        await addDoc(collection(db, "users", user.uid, "todos"), {
          title: todoText,
          completed: false,
          createdAt: serverTimestamp(),
        });

        todoInput.value = "";
      }

      await loadTodos(user.uid);
    } catch (error) {
      console.error("Todo save error:", error);
    }
  });
}

// Cancel editing
cancelEditBtn.addEventListener("click", resetEditMode);

// Load Todos
async function loadTodos(userId) {
  try {
    const todosRef = collection(db, "users", userId, "todos");
    const querySnapshot = await getDocs(todosRef);

    todoList.innerHTML = "";

    if (querySnapshot.empty) {
      todoList.innerHTML = `
        <div class="empty-state">
          <span>📝</span>
          <h3>No tasks yet!</h3>
          <p>Add your first todo and start being productive.</p>
        </div>
      `;

      totalCount.textContent = 0;
      completedCount.textContent = 0;
      pendingCount.textContent = 0;

      return;
    }

    totalCount.textContent = querySnapshot.size;

    let completed = 0;

    querySnapshot.forEach((todo) => {
      const todoData = todo.data();
      const todoId = todo.id;

      // Todo checkbox
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = todoData.completed;

      if (todoData.completed === true) {
        completed++;
      }

      checkbox.addEventListener("change", async () => {
        try {
          await updateDoc(doc(db, "users", userId, "todos", todoId), {
            completed: checkbox.checked,
          });

          await loadTodos(userId);
        } catch (error) {
          console.error("Todo update error:", error);
        }
      });

      // Todo item
      const li = document.createElement("li");
      li.className = "todo-item";
      li.appendChild(checkbox);

      // Todo title
      const title = document.createElement("span");
      title.textContent = todoData.title;
      li.appendChild(title);

      // Edit button
      const editBtn = document.createElement("button");
      editBtn.className = "edit-btn";
      editBtn.type = "button";
      editBtn.textContent = "Edit";

      editBtn.addEventListener("click", () => {
        editingTodoId = todoId;

        todoInput.value = todoData.title;
        addTodoBtn.textContent = "Save Changes";
        cancelEditBtn.hidden = false;

        todoInput.focus();
      });

      li.appendChild(editBtn);

      // Delete button
      const deleteBtn = document.createElement("button");
      deleteBtn.className = "delete-btn";
      deleteBtn.type = "button";
      deleteBtn.textContent = "Delete";

      deleteBtn.addEventListener("click", async () => {
        try {
          if (editingTodoId === todoId) {
            resetEditMode();
          }

          await deleteDoc(doc(db, "users", userId, "todos", todoId));

          await loadTodos(userId);
        } catch (error) {
          console.error("Todo delete error:", error);
        }
      });

      li.appendChild(deleteBtn);
      todoList.appendChild(li);
    });

    completedCount.textContent = completed;
    pendingCount.textContent = querySnapshot.size - completed;
  } catch (error) {
    console.error("Error loading todos:", error);
  }
}
