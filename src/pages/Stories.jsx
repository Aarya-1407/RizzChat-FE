
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { FiPlus } from "react-icons/fi";
import axios from "axios";
import "./Photos.css";
import "./Stories.css";

const API = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "https://rizzchat-be-pwvi.onrender.com")).replace(/\/$/, "");

function Stories() {
  const [stories, setStories] = useState([]);
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState(null);
  const [selectedUsername, setSelectedUsername] = useState(null);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const auth = getAuth();
  const nav = useNavigate();

  // Group stories by username
  const groupedStories = stories.reduce((acc, story) => {
    const username = story.username || "Unknown";
    if (!acc[username]) acc[username] = [];
    acc[username].push(story);
    return acc;
  }, {});

  const usernames = Object.keys(groupedStories);
  const currentUserStories = selectedUsername ? groupedStories[selectedUsername] : [];
  const currentStory = currentUserStories[currentStoryIndex] || null;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) nav("/login");
      else setEmail(user.email);
    });

    return () => unsubscribe();
  }, [auth, nav]);

  const loadStories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const res = await axios.get(`${API}/stories`, { timeout: 10000 });
      setStories(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to load stories:", err);
      setStories([]);
      setError(err.response?.data?.message || err.message || "Unable to load stories right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [stories]);

  useEffect(() => {
    if (!viewerOpen || !currentUserStories.length) return;

    const timer = setTimeout(() => {
      if (currentStoryIndex < currentUserStories.length - 1) {
        // Move to next story
        setCurrentStoryIndex(currentStoryIndex + 1);
      } else {
        // Close after last story
        setViewerOpen(false);
        setSelectedUsername(null);
        setCurrentStoryIndex(0);
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [viewerOpen, currentStoryIndex, currentUserStories]);

  const closeForm = () => {
    setShowForm(false);
    setFile(null);
    setCaption("");
  };

  const deleteStory = async (id) => {
    if (!id) return;

    const confirmed = window.confirm("Delete this story?");
    if (!confirmed) return;

    try {
      await axios.delete(`${API}/stories/${id}`, { timeout: 10000 });
      setStories((prevStories) => prevStories.filter((story) => story._id !== id));
      setError("");

      if (currentStory?._id === id) {
        setViewerOpen(false);
        setSelectedUsername(null);
        setCurrentStoryIndex(0);
      }
    } catch (err) {
      console.error("Delete error:", err);
      setError(err.response?.data?.message || err.message || "Failed to delete story");
    }
  };

  const handleUpload = (event) => {
    event.preventDefault();

    if (!file) {
      alert("Please choose an image");
      return;
    }
    if (caption.trim() === "") {
      alert("Caption cannot be empty");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("caption", caption);
    formData.append("username", email || "guest");

    setUploading(true);
    setError("");
    axios
      .post(`${API}/story`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then(() => {
        closeForm();
        loadStories();
      })
      .catch((err) => {
        console.error(err);
        setError(err.response?.data?.message || err.message || "Failed to upload story");
      })
      .finally(() => setUploading(false));
  };

  return (
    <div className="container">
      <div className="form-box">
        <h2>Stories</h2>

        <div className="button-group">
          <button
            onClick={() => setShowForm(true)}
            style={{
              backgroundColor: "#007bff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
            }}
          >
            <FiPlus /> Add Story
          </button>

          <button onClick={() => nav("/home")} style={{ backgroundColor: "#6c757d" }}>
            Home
          </button>
        </div>

        {error && (
          <p style={{ color: "#c0392b", marginBottom: "12px" }}>{error}</p>
        )}

        <div className="story-strip" ref={endRef}>
          {loading && <p>Loading stories...</p>}
          {!loading && usernames.length === 0 && !error && <p>No stories yet.</p>}
          {usernames.map((username) => {
            const firstStory = groupedStories[username][0];

            return (
              <div
                key={username}
                className="story-pill"
                onClick={() => {
                  setSelectedUsername(username);
                  setCurrentStoryIndex(0);
                  setViewerOpen(true);
                }}
              >
                <img className="story-avatar" src={firstStory.file_url} alt={firstStory.caption || "Story"} />
                <span>{username}</span>
              </div>
            );
          })}
        </div>

      </div>

      {viewerOpen && currentStory && (
        <div className="story-viewer-overlay" onClick={() => {
          setViewerOpen(false);
          setSelectedUsername(null);
          setCurrentStoryIndex(0);
        }}>
          <div className="story-viewer" onClick={(e) => e.stopPropagation()}>
            <button className="story-viewer-close" onClick={() => {
              setViewerOpen(false);
              setSelectedUsername(null);
              setCurrentStoryIndex(0);
            }}>
              ×
            </button>
            <div className="story-progress-bar">
              {currentUserStories.map((_, idx) => (
                <div
                  key={idx}
                  className={`progress-segment ${idx <= currentStoryIndex ? "active" : ""}`}
                />
              ))}
            </div>
            <img className="story-viewer-image" src={currentStory.file_url} alt={currentStory.caption || "Story"} />
            {Boolean(currentStory && (currentStory.username === email || currentStory.username === "guest")) && (
              <button
              type="button"
              className="story-viewer-delete-btn"
              onClick={(e) => {
                e.stopPropagation();
                deleteStory(currentStory._id);
              }}
              aria-label="Delete story"
              >
                Del
              </button>
            )}

            <div className="story-viewer-info">
              <div className="story-viewer-user">{currentStory.username || "Unknown"}</div>
              <div className="story-viewer-counter">{currentStoryIndex + 1} / {currentUserStories.length}</div>
              {currentStory.caption && <div className="story-viewer-caption">{currentStory.caption}</div>}
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>New Story</h2>
            <form onSubmit={handleUpload}>
              <div className="form-group">
                <label>Choose Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files[0])}
                />
              </div>

              <div className="form-group">
                <label>Caption</label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a caption"
                />
              </div>

              <div className="button-group">
                <button type="submit" disabled={uploading} style={{ backgroundColor: "#007bff" }}>
                  {uploading ? "Uploading..." : "Upload"}
                </button>
                <button type="button" onClick={closeForm} style={{ backgroundColor: "#6c757d" }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Stories;

