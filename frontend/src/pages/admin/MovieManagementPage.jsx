import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
} from "lucide-react";

import "./MovieManagementPage.css";
import AdminSidebar from "../../pages/admin/adminSidebar";
const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_URL = `${BASE_URL}/admin/movies`;
const PAGE_SIZE = 4;

const emptyForm = {
  // Store the selected movie's TMDB ID.
  tmdbId: null,
  title: "",
  description: "",
  duration: "",
  releaseDate: "",
  endDate: "",
  ageRating: "",
   // Let the admin choose the movie status instead of defaulting to Coming Soon.
  director: "",
  genre: "",
  language: "",
  castMembers: "",
  subtitles: "",
  posterUrl: "",
  trailerUrl: "",
};

function getFormData(movie) {
  return {
    tmdbId: movie.tmdb_id ?? null,
    title: movie.title || "",
    description: movie.description || "",
    duration: movie.duration ?? "",
    releaseDate: movie.release_date
      ? String(movie.release_date).slice(0, 10)
      : "",
    endDate: movie.end_date
      ? String(movie.end_date).slice(0, 10)
      : "",
    ageRating: movie.age_rating || "",
    director: movie.director || "",
    genre: Array.isArray(movie.genre)
      ? movie.genre.join(", ")
      : "",
    language: movie.language || "",
    castMembers: movie.cast_members || "",
    subtitles: Array.isArray(movie.subtitles)
      ? movie.subtitles.join(", ")
      : "",
    posterUrl: movie.poster_url || "",
    trailerUrl: movie.trailer_url || "",
  };
}

function getApiPayload(formData) {
  return {
    tmdb_id: formData.tmdbId,
    title: formData.title.trim(),
    description: formData.description.trim(),
    duration: Number(formData.duration),
    director: formData.director.trim(),
    cast_members: formData.castMembers.trim(),
    language: formData.language.trim(),
    age_rating: formData.ageRating.trim(),
    genre: formData.genre
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    subtitles: formData.subtitles
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    poster_url: formData.posterUrl.trim(),
    trailer_url: formData.trailerUrl.trim(),
    release_date: formData.releaseDate || null,
    end_date: formData.endDate || null,
  };
}

function getStatusLabel(status) {
  const labels = {
    coming_soon: "Coming Soon",
    now_showing: "Now Showing",
    ended: "Ended",
    unknown: "Unknown",
  };

  return labels[status] || "Unknown";
}

function AdminMoviePage() {
  const navigate = useNavigate();

  const [movies, setMovies] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingMovie, setEditingMovie] = useState(null);
  const [formData, setFormData] = useState({ ...emptyForm });

  // TMDB search input, results, loading state, and search status.
  const [tmdbSearch, setTmdbSearch] = useState("");
  const [tmdbResults, setTmdbResults] = useState([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [tmdbHasSearched, setTmdbHasSearched] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load movies from the protected Admin API.
  async function loadMovies() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}?page=1&limit=100`, {
        method: "GET",
        credentials: "include",
      });

      const data = await response.json();

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error("You do not have Admin permission.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not load movies.");
      }

      setMovies(data.data?.items || []);
    } catch (err) {
      setError(err.message || "Something went wrong while loading movies.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMovies();
  }, []);

  // Search movies by title.
  const filteredMovies = useMemo(() => {
    return movies.filter((movie) => {
      const matchesSearch = movie.title
        ?.toLowerCase()
        .includes(search.trim().toLowerCase());

      const matchesStatus =
        !selectedStatus ||
        movie.computed_status === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [movies, search, selectedStatus]);

  // Client-side pagination.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredMovies.length / PAGE_SIZE)
  );

  const visibleMovies = filteredMovies.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  // Keep the current page valid after searching or deleting.
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // Movie statistics.
  const nowShowing = movies.filter(
    (movie) => movie.computed_status === "now_showing"
  ).length;

  const comingSoon = movies.filter(
    (movie) => movie.computed_status === "coming_soon"
  ).length;

  // Open Add Movie form.
  function openAddForm() {
    setError("");
    setSuccess("");
    setEditingMovie(null);
    setFormData({ ...emptyForm });

    // Clear the previous TMDB search when opening the form.
    setTmdbSearch("");
    setTmdbResults([]);
    setTmdbHasSearched(false);

    setShowForm(true);
  }

  // Open Edit Movie form.
  function openEditForm(movie) {
    setError("");
    setSuccess("");
    setEditingMovie(movie);
    setFormData(getFormData(movie));
    setShowForm(true);
  }

  // Update form fields.
  function handleFormChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Search TMDB for movies using the title entered by the admin.
  async function handleTMDBSearch() {
    if (!tmdbSearch.trim()) {
      setError("Please enter a movie title.");
      return;
    }

    setError("");
    setTmdbLoading(true);
    setTmdbResults([]);

    try {
      const response = await fetch(
        `${API_URL}/tmdb/search?q=${encodeURIComponent(tmdbSearch.trim())}`,
        { credentials: "include" }
      );

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error("You do not have Admin permission.");
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "TMDB search failed.");
      }

      setTmdbResults(data.data || []);
      setTmdbHasSearched(true);
    } catch (err) {
      setError(err.message || "Could not search TMDB.");
    } finally {
      setTmdbLoading(false);
    }
  }

  // Fetch the selected movie's details and fill the Add Movie form.
  async function handleTMDBSelect(movie) {
    setError("");
    setTmdbLoading(true);
    setTmdbHasSearched(false);

    try {
      const response = await fetch(
        `${API_URL}/tmdb/${movie.id}`,
        { credentials: "include" }
      );

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error("You do not have Admin permission.");
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load movie details.");
      }

      const details = data.data;

      // Find the director.
      const director = details.credits?.crew?.find(
        (person) => person.job === "Director"
      );

      // Get the first 5 actors.
      const cast = details.credits?.cast
        ?.slice(0, 5)
        .map((person) => person.name)
        .join(", ") || "";

      // Find a YouTube trailer.
      const trailer = details.videos?.results?.find(
        (video) =>
          video.site === "YouTube" &&
          video.type === "Trailer"
      );

      // Fill available fields from TMDB.
      // The admin still chooses the Finnish age rating, subtitles, and end date.
      setFormData({
        ...emptyForm,
        tmdbId: details.id,
        title: details.title || "",
        description: details.overview || "",
        duration: details.runtime || "",
        releaseDate: details.release_date || "",
        director: director?.name || "",
        castMembers: cast,
        genre: details.genres?.map((genre) => genre.name).join(", ") || "",
        language:
          details.spoken_languages?.find(
            (language) => language.iso_639_1 === details.original_language
          )?.english_name || details.original_language || "",
        posterUrl: details.poster_path
          ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
          : "",
        trailerUrl: trailer
          ? `https://www.youtube.com/watch?v=${trailer.key}`
          : "",
      });

      setTmdbSearch("");
      setTmdbResults([]);
    } catch (err) {
      setError(err.message || "Could not fetch movie details.");
    } finally {
      setTmdbLoading(false);
    }
  }

  // Save a new movie or update an existing movie.
  async function saveMovie(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!formData.title.trim()) {
      setError("Please enter a movie title.");
      return;
    }

    if (!formData.duration || Number(formData.duration) <= 0) {
      setError("Please enter a valid movie duration.");
      return;
    }

    setSaving(true);

    try {
      const isEditing = Boolean(editingMovie);

      const url = isEditing
        ? `${API_URL}/${editingMovie.movie_id}`
        : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(getApiPayload(formData)),
      });

      const data = await response.json();

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error("You do not have Admin permission.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not save the movie.");
      }

      await loadMovies();

      setShowForm(false);
      setEditingMovie(null);
      setFormData({ ...emptyForm });
      setPage(1);

      setSuccess(
        isEditing
          ? "Movie updated successfully."
          : "Movie added successfully."
      );
    } catch (err) {
      setError(err.message || "Something went wrong while saving the movie.");
    } finally {
      setSaving(false);
    }
  }

  // Cancel Add/Edit form.
  function cancelForm() {
    setShowForm(false);
    setEditingMovie(null);
    setFormData({ ...emptyForm });
    setError("");
  }

  // Delete a movie.
  async function deleteMovie(movie) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${movie.title}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(movie.movie_id);

    try {
      const response = await fetch(`${API_URL}/${movie.movie_id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await response.json();

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error("You do not have Admin permission.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not delete the movie.");
      }

      setMovies((current) =>
        current.filter((item) => item.movie_id !== movie.movie_id)
      );

      setSuccess("Movie deleted successfully.");
      setPage(1);
    } catch (err) {
      setError(err.message || "Something went wrong while deleting the movie.");
    } finally {
      setDeletingId(null);
    }
  }

  // Log out using the existing session authentication.
  async function handleLogout() {
    try {
      const response = await fetch(`${BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Could not log out. Please try again.");
      }

      navigate("/login");
    } catch (err) {
      setError(err.message);
    }
  }

  
return (
  <div className="admin-page">
    <div className="page-container">
      <div className="admin-layout">
        <AdminSidebar onLogout={handleLogout} />

      <main className="admin-main">
 
<div className="admin-page-header">
  <div className="admin-page-heading">
    <div className="admin-page-heading-title">
      <Clapperboard size={34} />
      <h1>Movie Management</h1>
    </div>

    <p>
      Manage movies, movie details, and their availability in RIO Cinema.
    </p>
  </div>

  {!showForm && (
    <div className="admin-page-header-actions">
      <button
        className="add-movie-button"
        onClick={openAddForm}
      >
        <Plus size={18} />
        Add Movies
      </button>
    </div>
  )}
</div>

          {error && (
            <p className="empty-message" role="alert">
              {error}
            </p>
          )}


          {success && (
            <p className="empty-message" role="status">
              {success}
            </p>
          )}

          {showForm ? (
            /* Add / Edit Movie Form */
            <section className="add-movie-form-container">
              <h2>
                {editingMovie ? "Edit Movie" : "Add New Movie"}
              </h2>

              {/* TMDB search is available only when adding a new movie. */}
              {!editingMovie && (
                <div className="tmdb-search-section">
                  <label>Search TMDB (Optional)</label>

                  <div className="tmdb-search-row">
                    <input
                      type="text"
                      placeholder="Search movie title, e.g. Avatar"
                      value={tmdbSearch}
                      onChange={(event) => setTmdbSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleTMDBSearch();
                        }
                      }}
                    />

                    <button
                      type="button"
                      onClick={handleTMDBSearch}
                      disabled={tmdbLoading}
                    >
                      {tmdbLoading ? "Searching..." : "Search"}
                    </button>
                  </div>

                  {/* Show up to five matching movies from TMDB. */}
                  {tmdbResults.length > 0 && (
                    <div className="tmdb-results">
                      {tmdbResults.slice(0, 5).map((movie) => (
                        <button
                          key={movie.id}
                          type="button"
                          className="tmdb-result"
                          onClick={() => handleTMDBSelect(movie)}
                        >
                          {movie.poster_path ? (
                            <img
                              src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                              alt=""
                            />
                          ) : (
                            <div className="tmdb-no-poster">
                              <Clapperboard size={18} />
                            </div>
                          )}

                          <div className="tmdb-result-info">
                            <strong>{movie.title}</strong>
                            <span>
                              {movie.release_date?.slice(0, 4) || "Unknown year"}
                            </span>
                          </div>

                          <ChevronRight
                            size={18}
                            className="tmdb-result-arrow"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Show a message when no matching movies are found. */}
                  {tmdbHasSearched && !tmdbLoading && tmdbResults.length === 0 && (
                    <p className="tmdb-no-results" role="status">
                      No movies found. Try another title or check the spelling.
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={saveMovie}>
                <div className="form-grid">
                  {/* Left column */}
                  <div className="form-column">
                    <div className="form-group">
                      <label>
                        Movie Title<span>*</span>
                      </label>

                      <input
                        type="text"
                        name="title"
                        maxLength="255"
                        value={formData.title}
                        onChange={handleFormChange}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Duration (minutes)<span>*</span>
                      </label>

                      <input
                        type="number"
                        name="duration"
                        min="1"
                        step="1"
                        value={formData.duration}
                        onChange={handleFormChange}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Age Rating</label>

                      <select
                        name="ageRating"
                        value={formData.ageRating}
                        onChange={handleFormChange}
                      >
                        <option value="">Select age rating</option>
                        <option value="S">S - Suitable for all ages</option>
                        <option value="7">7 - Age 7 and above</option>
                        <option value="12">12 - Age 12 and above</option>
                        <option value="16">16 - Age 16 and above</option>
                        <option value="18">18 - Age 18 and above</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Director</label>

                      <input
                        type="text"
                        name="director"
                        maxLength="150"
                        value={formData.director}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Genre</label>

                      <input
                        type="text"
                        name="genre"
                        placeholder="e.g. Action, Drama, Comedy"
                        value={formData.genre}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Cast members</label>

                      <input
                        type="text"
                        name="castMembers"
                        placeholder="Actor names"
                        value={formData.castMembers}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Description</label>

                      <input
                        type="text"
                        name="description"
                        placeholder="Short movie description"
                        value={formData.description}
                        onChange={handleFormChange}
                      />
                    </div>
                  </div>

                  {/* Right column */}
                  <div className="form-column">
                    <div className="form-group">
                      <label>Release date</label>

                      <input
                        type="date"
                        name="releaseDate"
                        value={formData.releaseDate}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>End date</label>

                      <input
                        type="date"
                        name="endDate"
                        min={formData.releaseDate || undefined}
                        value={formData.endDate}
                        onChange={handleFormChange}
                      />

                      <small>
                        The movie will automatically become Ended after this date.
                        Leave empty if the movie has no planned end date.
                      </small>
                    </div>

                    <div className="form-group">
                      <label>Language</label>

                      <input
                        type="text"
                        name="language"
                        maxLength="100"
                        value={formData.language}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Subtitles</label>

                      <input
                        type="text"
                        name="subtitles"
                        placeholder="e.g. English, Finnish"
                        value={formData.subtitles}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Poster URL</label>

                      <input
                        type="url"
                        name="posterUrl"
                        value={formData.posterUrl}
                        onChange={handleFormChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Trailer URL</label>

                      <input
                        type="url"
                        name="trailerUrl"
                        value={formData.trailerUrl}
                        onChange={handleFormChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Form buttons */}
                <div className="form-buttons">
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={cancelForm}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="save-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingMovie
                        ? "Update Movie"
                        : "Save Movie"}
                  </button>
                </div>
              </form>
            </section>
          ) : (
            /* Movie Management List */
            <>
             

              {/* Summary cards */}
              <section className="summary-cards">
                <div className="summary-card">
                  <strong>{movies.length}</strong>
                  <span>Total Movies</span>
                </div>

                <div className="summary-card">
                  <strong>{nowShowing}</strong>
                  <span>Now Showing</span>
                </div>

                <div className="summary-card">
                  <strong>{comingSoon}</strong>
                  <span>Coming Soon</span>
                </div>
              </section>

              {/* Search + Status Filter */}
              <div className="movie-filters">
                <div className="movie-search">
                  <Search size={21} />
                  <input
                    type="text"
                    placeholder="Search movies"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <select
                  className="movie-status-filter"
                  value={selectedStatus}
                  onChange={(event) => {
                    setSelectedStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Movies</option>
                  <option value="now_showing">Now Showing</option>
                  <option value="coming_soon">Coming Soon</option>
                  <option value="ended">Ended</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>

              {/* Pagination */}
              <div className="pagination">
                <button
                  onClick={() =>
                    setPage((current) => Math.max(1, current - 1))
                  }
                  disabled={page === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft />
                </button>

                <span>
                  {page} / {totalPages}
                </span>

                <button
                  onClick={() =>
                    setPage((current) =>
                      Math.min(totalPages, current + 1)
                    )
                  }
                  disabled={page === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight />
                </button>
              </div>

              {/* Movie list */}
              <section className="movie-list">
                <h2>Movie List</h2>

                {loading ? (
                  <p className="empty-message">
                    Loading movies...
                  </p>
                ) : visibleMovies.length === 0 ? (
                  <p className="empty-message">
                    No movies found.
                  </p>
                ) : (
                  visibleMovies.map((movie) => (
                    <div
                      className="movie-row"
                      key={movie.movie_id}
                    >
                      <div className="movie-name">
                        <Clapperboard size={23} />
                        <span>{movie.title}</span>
                      </div>

                      <span
                        className={`movie-status ${
                          movie.computed_status === "coming_soon"
                            ? "coming-soon"
                            : movie.computed_status === "ended"
                              ? "ended"
                              : movie.computed_status === "unknown"
                                ? "unknown"
                                : ""
                        }`}
                      >
                        {getStatusLabel(movie.computed_status)}
                      </span>

                      <div className="movie-actions">
                        <button
                          onClick={() => openEditForm(movie)}
                          aria-label={`Edit ${movie.title}`}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => deleteMovie(movie)}
                          aria-label={`Delete ${movie.title}`}
                          disabled={deletingId === movie.movie_id}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
    </div>
  );
}

export default AdminMoviePage;
