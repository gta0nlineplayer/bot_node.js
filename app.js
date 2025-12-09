// Initialize Markdown-it with plugins
const md = window.markdownit({
  html: true,
  linkify: true,
  typographer: true,
  highlight: function (str, lang) {
    if (lang && window.hljs && window.hljs.getLanguage(lang)) {
      try {
        return window.hljs.highlight(str, { language: lang }).value;
      } catch (__) {}
    }
    return "";
  }
})
  .use(window.markdownitFootnote)
  .use(window.markdownitTaskLists)
  .use(window.markdownitContainer, "callout");

// File type icons mapping
const fileIcons = {
  // Documents
  'md': 'fa-file-alt',
  'txt': 'fa-file-alt',
  'pdf': 'fa-file-pdf',
  'html': 'fa-file-code',
  'doc': 'fa-file-word',
  'docx': 'fa-file-word',
  'ppt': 'fa-file-powerpoint',
  'pptx': 'fa-file-powerpoint',
  'xls': 'fa-file-excel',
  'xlsx': 'fa-file-excel',
  
  // Images
  'jpg': 'fa-file-image',
  'jpeg': 'fa-file-image',
  'png': 'fa-file-image',
  'gif': 'fa-file-image',
  'svg': 'fa-file-image',
  'webp': 'fa-file-image',
  'bmp': 'fa-file-image',
  
  // Audio
  'mp3': 'fa-file-audio',
  'wav': 'fa-file-audio',
  'ogg': 'fa-file-audio',
  
  // Video
  'mp4': 'fa-file-video',
  'mov': 'fa-file-video',
  'avi': 'fa-file-video',
  'mkv': 'fa-file-video',
  
  // Archives
  'zip': 'fa-file-archive',
  'rar': 'fa-file-archive',
  'tar': 'fa-file-archive',
  'gz': 'fa-file-archive',
  
  // Code
  'js': 'fa-file-code',
  'html': 'fa-file-code',
  'css': 'fa-file-code',
  'py': 'fa-file-code',
  'java': 'fa-file-code',
  'cpp': 'fa-file-code',
  'c': 'fa-file-code',
  'php': 'fa-file-code',
  'json': 'fa-file-code',
  'xml': 'fa-file-code',
  
  // Default
  'default': 'fa-file'
};

// Preprocess markdown text
function preprocessMarkdown(text) {
  text = text.replace(/==([^=]+)==/g, "<mark>$1</mark>");
  text = text.replace(/\[\[([^\]]+)\]\]/g, (match, p1) => {
    const [link, display] = p1.split("|");
    return `[${display || link}](${encodeURIComponent(link)}.md)`;
  });
  return text;
}

// Process callouts in the rendered HTML
function postprocessCallouts(container) {
  const blocks = container.querySelectorAll("blockquote");
  blocks.forEach((bq) => {
    const firstP = bq.querySelector("p:first-child");
    if (!firstP) return;
    const m = firstP.textContent.trim().match(/^\[!([A-Za-z]+)\]\s*(.*)$/);
    if (!m) return;

    const type = m[1].toLowerCase();
    const title = m[2] || type.charAt(0).toUpperCase() + type.slice(1);

    firstP.remove();
    const div = document.createElement("div");
    div.className = `callout ${type}`;

    const header = document.createElement("div");
    header.className = "callout-title";

    let icon;
    switch (type) {
      case "note":
        icon = "fa-info-circle";
        break;
      case "tip":
        icon = "fa-lightbulb";
        break;
      case "warning":
        icon = "fa-exclamation-triangle";
        break;
      case "danger":
        icon = "fa-skull-crossbones";
        break;
      default:
        icon = "fa-info-circle";
    }

    header.innerHTML = `<i class="fas ${icon}"></i> ${title}`;
    div.appendChild(header);

    while (bq.firstChild) div.appendChild(bq.firstChild);
    bq.replaceWith(div);
  });
}

// Get file extension
function getFileExtension(filename) {
  return filename.split('.').pop().toLowerCase();
}

// Get file icon class
function getFileIcon(filename) {
  const ext = getFileExtension(filename);
  return fileIcons[ext] || fileIcons.default;
}

// Build the sidebar file tree
function buildSidebar(tree) {
  const container = document.getElementById("tree");
  container.innerHTML = "";

  function buildNode(node) {
    if (node.type === "dir") {
      const details = document.createElement("details");
      const savedState = localStorage.getItem(`dir-${node.path}`);
      details.open = savedState !== 'closed';
      
      // Store node reference for later use
      details.__node__ = node;
      
      const summary = document.createElement("summary");
      summary.innerHTML = `<i class="fas fa-folder"></i> ${node.name}`;
      details.appendChild(summary);

      const ul = document.createElement("ul");
      node.children.forEach((child) => {
        ul.appendChild(buildNode(child));
      });
      details.appendChild(ul);
      
      // Save state when toggled
      summary.addEventListener('click', (e) => {
        setTimeout(() => {
          localStorage.setItem(`dir-${node.path}`, details.open ? 'open' : 'closed');
        }, 0);
      });
      
      return details;
    } else {
      const li = document.createElement("li");
      li.className = "file";
      
      const icon = document.createElement("i");
      icon.className = `fas ${getFileIcon(node.name)} file-icon`;
      
      const nameSpan = document.createElement("span");
      nameSpan.textContent = node.name.replace(/\.[^/.]+$/, ""); // Remove extension
      
      li.appendChild(icon);
      li.appendChild(nameSpan);
      
      li.dataset.url = node.url;
      li.dataset.path = node.path;
      li.onclick = () => loadContent(node.url, node.path, li);
      return li;
    }
  }

  tree.children.forEach((dir) => {
    container.appendChild(buildNode(dir));
  });
}

// Track active note
let currentActive = null;
function setActive(li) {
  if (currentActive) currentActive.classList.remove("active");
  currentActive = li;
  if (li) li.classList.add("active");
}

// Show loading indicator
function showLoading() {
  document.getElementById('loading').classList.add('active');
}

// Hide loading indicator
function hideLoading() {
  document.getElementById('loading').classList.remove('active');
}

// Load PDF using PDF.js with improved mobile support
async function loadPDF(url) {
  return new Promise((resolve, reject) => {
    // Check if PDF.js is available
    if (typeof pdfjsLib === 'undefined') {
      reject(new Error('PDF.js library not loaded'));
      return;
    }
    
    // Set PDF.js worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    
    // Load the PDF
    const loadingTask = pdfjsLib.getDocument(url);
    loadingTask.promise.then(pdf => {
      const viewer = document.getElementById("viewer");
      const isMobile = window.innerWidth < 768;
      
      viewer.innerHTML = `
        <div class="pdf-container">
          <div id="pdf-pages" class="pdf-scroll-container"></div>
          <div class="pdf-controls">
            <button class="pdf-nav-btn" id="pdf-prev">
              <i class="fas fa-chevron-left"></i>
            </button>
            <span class="pdf-page-info">
              Page <span id="pdf-current-page">1</span> of <span id="pdf-total-pages">${pdf.numPages}</span>
            </span>
            <button class="pdf-nav-btn" id="pdf-next">
              <i class="fas fa-chevron-right"></i>
            </button>
            ${!isMobile ? `
              <button class="pdf-nav-btn" id="pdf-zoom-out">
                <i class="fas fa-search-minus"></i>
              </button>
              <button class="pdf-nav-btn" id="pdf-zoom-in">
                <i class="fas fa-search-plus"></i>
              </button>
            ` : ''}
          </div>
        </div>
      `;
      
      const pagesContainer = document.getElementById('pdf-pages');
      let currentPage = 1;
      let currentScale = isMobile ? 1.0 : 1.5;
      
      // Function to update page info
      function updatePageInfo() {
        const currentPageEl = document.getElementById('pdf-current-page');
        const totalPagesEl = document.getElementById('pdf-total-pages');
        if (currentPageEl) currentPageEl.textContent = currentPage;
        if (totalPagesEl) totalPagesEl.textContent = pdf.numPages;
      }
      
      // Function to render a page
      function renderPage(pageNum) {
        // Clear previous pages
        pagesContainer.innerHTML = '';
        
        pdf.getPage(pageNum).then(page => {
          const viewport = page.getViewport({ scale: currentScale });
          
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.height = viewport.height;
          canvas.width = viewport.width;
          canvas.className = 'pdf-page';
          
          const renderContext = {
            canvasContext: context,
            viewport: viewport
          };
          
          page.render(renderContext).promise.then(() => {
            pagesContainer.appendChild(canvas);
            updatePageInfo();
            
            // Scroll to top when page changes
            pagesContainer.scrollTo(0, 0);
          }).catch(renderError => {
            console.error('Error rendering PDF page:', renderError);
            pagesContainer.innerHTML = `
              <div class="error-message">
                <h3>Failed to render PDF page</h3>
                <p>${renderError.message}</p>
              </div>
            `;
          });
        }).catch(pageError => {
          console.error('Error getting PDF page:', pageError);
          pagesContainer.innerHTML = `
            <div class="error-message">
              <h3>Failed to load PDF page</h3>
              <p>${pageError.message}</p>
            </div>
          `;
        });
      }
      
      // Navigation handlers
      const prevBtn = document.getElementById('pdf-prev');
      const nextBtn = document.getElementById('pdf-next');
      
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (currentPage > 1) {
            currentPage--;
            renderPage(currentPage);
          }
        });
      }
      
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          if (currentPage < pdf.numPages) {
            currentPage++;
            renderPage(currentPage);
          }
        });
      }
      
      // Desktop zoom handlers
      if (!isMobile) {
        const zoomInBtn = document.getElementById('pdf-zoom-in');
        const zoomOutBtn = document.getElementById('pdf-zoom-out');
        
        if (zoomInBtn) {
          zoomInBtn.addEventListener('click', () => {
            currentScale += 0.25;
            renderPage(currentPage);
          });
        }
        
        if (zoomOutBtn) {
          zoomOutBtn.addEventListener('click', () => {
            if (currentScale > 0.5) {
              currentScale -= 0.25;
              renderPage(currentPage);
            }
          });
        }
      }
      
      // Add keyboard navigation
      document.addEventListener('keydown', handleKeyNavigation);
      
      function handleKeyNavigation(e) {
        if (e.key === 'ArrowLeft' && currentPage > 1) {
          currentPage--;
          renderPage(currentPage);
        } else if (e.key === 'ArrowRight' && currentPage < pdf.numPages) {
          currentPage++;
          renderPage(currentPage);
        }
      }
      
      // Cleanup function
      const cleanup = () => {
        document.removeEventListener('keydown', handleKeyNavigation);
      };
      
      // Start rendering from first page
      renderPage(1);
      
      // Resolve with cleanup function
      resolve(cleanup);
    }).catch(error => {
      console.error('PDF loading error:', error);
      reject(error);
    });
  });
}

// Load and display content based on file type
async function loadContent(url, path, li) {
  // Abort any previous loading
  if (window.currentContentAbortController) {
    window.currentContentAbortController.abort();
  }
  
  setActive(li);
  showLoading();
  
  // Create new abort controller for this request
  window.currentContentAbortController = new AbortController();
  const signal = window.currentContentAbortController.signal;
  
  try {
    const extension = getFileExtension(url);
    const viewer = document.getElementById("viewer");
    
    // Update URL with clean path (without raw GitHub URL)
    const cleanPath = path.replace(/^contents\//, '');
    history.replaceState(null, null, `#${encodeURIComponent(cleanPath)}`);
    
    // Handle different file types
    if (['md', 'txt'].includes(extension)) {
      // Text-based files - fetch as text
      const fetchUrl = url.startsWith("http")
        ? url
        : `./${url.replace(/^\.?\//, "")}`;
        
      const res = await fetch(fetchUrl, { signal });
      if (!res.ok) throw new Error("Failed to fetch");
      
      const raw = await res.text();
      
      if (extension === 'md') {
        // Markdown files
        const html = md.render(preprocessMarkdown(raw));
        const safe = DOMPurify.sanitize(html);
        viewer.innerHTML = `<div class="markdown-container">${safe}</div>`;
        postprocessCallouts(viewer.querySelector('.markdown-container'));
      } else {
        // Plain text files
        viewer.innerHTML = `<div class="text-container">${raw}</div>`;
      }
    } 
    else if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp'].includes(extension)) {
      // Image files - display directly with loading state
      viewer.innerHTML = `
        <div class="image-container">
          <img src="${url}" alt="${path}" onload="hideLoading()" onerror="this.onerror=null;hideLoading();document.getElementById('viewer').innerHTML='<div class=\'error-message\'><h3>Failed to load image</h3><p>The image could not be loaded.</p></div>'" />
        </div>
      `;
      // Hide loading after a timeout in case image events don't fire
      setTimeout(hideLoading, 3000);
    }
    else if (extension === 'pdf') {
      // PDF files - use PDF.js to render
      await loadPDF(url);
    }
    else {
      // Unsupported file types - show download option
      viewer.innerHTML = `
        <div class="unsupported-file">
          <i class="fas ${getFileIcon(url)}"></i>
          <h3>Unsupported File Type</h3>
          <p>This file type (${extension}) cannot be previewed directly.</p>
          <a href="${url}" download="${path}" class="download-btn">
            <i class="fas fa-download"></i> Download File
          </a>
        </div>
      `;
    }

    // Close sidebar on mobile after selection
    if (window.innerWidth < 768) {
      document.getElementById("sidebar").classList.remove("active");
      document.getElementById("sidebarOverlay").classList.remove("active");
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      console.log('Content loading was aborted');
      return;
    }
    
    console.error("Failed to load content:", err);
    document.getElementById("viewer").innerHTML = `
      <div class="error-message">
        <h3>Failed to load content</h3>
        <p>${err.message}</p>
        <p>For PDF files, you can <a href="${url}" download class="download-btn">download it instead</a>.</p>
      </div>`;
  } finally {
    hideLoading();
  }
}

// Build the file tree
function buildTree(files) {
  const root = { type: "root", children: [] };
  files.forEach((f) => {
    const cleanPath = f.path.replace(/^\.?\//, "");
    const parts = cleanPath.replace(/^contents\//, "").split("/");
    let cur = root;
    let currentPath = "";
    
    parts.forEach((p, i) => {
      currentPath += (currentPath ? "/" : "") + p;
      
      if (i === parts.length - 1) {
        cur.children.push({
          type: "file",
          name: p,
          url: f.url.startsWith("http") ? f.url : cleanPath,
          path: currentPath
        });
      } else {
        let dir = cur.children.find(
          (c) => c.type === "dir" && c.name === p
        );
        if (!dir) {
          dir = { type: "dir", name: p, children: [], path: currentPath };
          cur.children.push(dir);
        }
        cur = dir;
      }
    });
  });
  return root;
}

// Search functionality with debounce
function setupSearch(tree) {
  const searchInput = document.getElementById("search");
  const allFiles = flattenTree(tree);
  let searchTimeout = null;

  searchInput.addEventListener("input", (e) => {
    const query = e.target.value.toLowerCase().trim();
    
    // Debounce search to improve performance
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      performSearch(query);
    }, 300);
  });
  
  function performSearch(query) {
    document.querySelectorAll("#tree li.file").forEach((li) => {
      const fileName = li.textContent.toLowerCase();
      const filePath = li.dataset.path.toLowerCase();
      
      if (query.length < 2) {
        li.style.display = "flex";
        li.parentElement.style.display = "block";
        return;
      }
      
      const matchesName = fileName.includes(query);
      const matchesPath = filePath.includes(query);
      
      li.style.display = (matchesName || matchesPath) ? "flex" : "none";
    });
    
    // Show/hide empty folders
    document.querySelectorAll("#tree details").forEach(details => {
      const visibleItems = details.querySelectorAll("li.file[style='flex']").length;
      const visibleFolders = details.querySelectorAll("details:not([style*='none'])").length;
      
      details.style.display = (visibleItems > 0 || visibleFolders > 0) ? "block" : "none";
    });
  }
}

function flattenTree(node) {
  let files = [];
  if (node.type === "file") {
    files.push({
      name: node.name.replace(/\.[^/.]+$/, ""),
      url: node.url,
      path: node.path
    });
  } else if (node.children) {
    node.children.forEach((child) => {
      files = files.concat(flattenTree(child));
    });
  }
  return files;
}

// Add this function to safely render HTML content
function renderHtmlContent(htmlContent) {
  const viewer = document.getElementById("viewer");
  
  // Create a container for the HTML content
  const container = document.createElement('div');
  container.className = 'html-container';
  
  // Use DOMPurify to sanitize the HTML for security
  const safeHtml = DOMPurify.sanitize(htmlContent, {
    ADD_TAGS: ['style'], // Allow style tags
    ADD_ATTR: ['style'], // Allow style attributes
    ALLOW_DATA_ATTR: false // Disallow data attributes for security
  });
  
  container.innerHTML = safeHtml;
  viewer.innerHTML = '';
  viewer.appendChild(container);
}

// Update the loadContent function to handle HTML files
async function loadContent(url, path, li) {
  // Abort any previous loading
  if (window.currentContentAbortController) {
    window.currentContentAbortController.abort();
  }
  
  setActive(li);
  showLoading();
  
  // Create new abort controller for this request
  window.currentContentAbortController = new AbortController();
  const signal = window.currentContentAbortController.signal;
  
  try {
    const extension = getFileExtension(url);
    const viewer = document.getElementById("viewer");
    
    // Update URL with clean path (without raw GitHub URL)
    const cleanPath = path.replace(/^contents\//, '');
    history.replaceState(null, null, `#${encodeURIComponent(cleanPath)}`);
    
    // Handle different file types
    if (['md', 'txt', 'html', 'htm'].includes(extension)) {
      // Text-based files - fetch as text
      const fetchUrl = url.startsWith("http")
        ? url
        : `./${url.replace(/^\.?\//, "")}`;
        
      const res = await fetch(fetchUrl, { signal });
      if (!res.ok) throw new Error("Failed to fetch");
      
      const raw = await res.text();
      
      if (extension === 'md') {
        // Markdown files
        const html = md.render(preprocessMarkdown(raw));
        const safe = DOMPurify.sanitize(html);
        viewer.innerHTML = `<div class="markdown-container">${safe}</div>`;
        postprocessCallouts(viewer.querySelector('.markdown-container'));
      } else if (extension === 'html' || extension === 'htm') {
        // HTML files - render directly with security sanitization
        renderHtmlContent(raw);
      } else {
        // Plain text files
        viewer.innerHTML = `<div class="text-container">${raw}</div>`;
      }
    } 
    else if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp'].includes(extension)) {
      // Image files - display directly with loading state
      viewer.innerHTML = `
        <div class="image-container">
          <img src="${url}" alt="${path}" onload="hideLoading()" onerror="this.onerror=null;hideLoading();document.getElementById('viewer').innerHTML='<div class=\'error-message\'><h3>Failed to load image</h3><p>The image could not be loaded.</p></div>'" />
        </div>
      `;
      // Hide loading after a timeout in case image events don't fire
      setTimeout(hideLoading, 3000);
    }
    else if (extension === 'pdf') {
      // PDF files - use PDF.js to render
      await loadPDF(url);
    }
    else if (['xml', 'atom', 'rss'].includes(extension)) {
      // Blogger/XML feed files - parse and display as blog
      const fetchUrl = url.startsWith("http")
        ? url
        : `./${url.replace(/^\.?\//, "")}`;
        
      const res = await fetch(fetchUrl, { signal });
      if (!res.ok) throw new Error("Failed to fetch XML feed");
      
      const raw = await res.text();
      const posts = parseBloggerFeed(raw);
      displayBlogPosts(posts);
    }
    else {
      // Unsupported file types - show download option
      viewer.innerHTML = `
        <div class="unsupported-file">
          <i class="fas ${getFileIcon(url)}"></i>
          <h3>Unsupported File Type</h3>
          <p>This file type (${extension}) cannot be previewed directly.</p>
          <a href="${url}" download="${path}" class="download-btn">
            <i class="fas fa-download"></i> Download File
          </a>
        </div>
      `;
    }

    // Close sidebar on mobile after selection
    if (window.innerWidth < 768) {
      document.getElementById("sidebar").classList.remove("active");
      document.getElementById("sidebarOverlay").classList.remove("active");
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      console.log('Content loading was aborted');
      return;
    }
    
    console.error("Failed to load content:", err);
    document.getElementById("viewer").innerHTML = `
      <div class="error-message">
        <h3>Failed to load content</h3>
        <p>${err.message}</p>
        <p>For certain files, you can <a href="${url}" download class="download-btn">download it instead</a>.</p>
      </div>`;
  } finally {
    hideLoading();
  }
}

// Fetch files directly from your GitHub repo
async function fetchFromGitHub() {
  const owner = "browished";
  const repo = "neetcontents";

  for (const branch of ["main", "master"]) {
    try {
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;
      const res = await fetch(apiUrl);
      if (!res.ok) continue;

      const data = await res.json();
      if (!data.tree) continue;

      return data.tree
        .filter(
          (it) =>
            it.type === "blob" &&
            it.path.startsWith("contents/")
        )
        .map((it) => ({
          path: it.path,
          url: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${it.path}`,
        }));
    } catch (err) {
      console.error("GitHub fetch error:", err);
      continue;
    }
  }
  return null;
}

// Auto discover files
async function discoverFiles() {
  const files = await fetchFromGitHub();
  if (files && files.length) return files;
  return null;
}

// Theme management
function applySavedTheme() {
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    updateThemeIcons("dark");
  } else {
    updateThemeIcons("light");
  }
}

function toggleTheme() {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  localStorage.setItem("theme", isDark ? "dark" : "light");
  updateThemeIcons(isDark ? "dark" : "light");
}

function updateThemeIcons(theme) {
  const icons = document.querySelectorAll(
    ".icon-btn .fa-moon, .icon-btn .fa-sun"
  );
  icons.forEach((icon) => {
    icon.className = theme === "dark" ? "fas fa-sun" : "fas fa-moon";
  });
}

// Initialize app
async function init() {
  applySavedTheme();

  // Add event listeners
  document.getElementById("toggleSidebar").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("active");
    document.getElementById("sidebarOverlay").classList.toggle("active");
  });
  
  document.getElementById("sidebarOverlay").addEventListener("click", () => {
    document.getElementById("sidebar").classList.remove("active");
    document.getElementById("sidebarOverlay").classList.remove("active");
  });
  
  document.getElementById("collapseAll").addEventListener("click", () => {
    document.querySelectorAll("#tree details").forEach((d) => {
      d.open = false;
      if (d.__node__ && d.__node__.path) {
        localStorage.setItem(`dir-${d.__node__.path}`, 'closed');
      }
    });
  });
  
  document.getElementById("expandAll").addEventListener("click", () => {
    document.querySelectorAll("#tree details").forEach((d) => {
      d.open = true;
      if (d.__node__ && d.__node__.path) {
        localStorage.setItem(`dir-${d.__node__.path}`, 'open');
      }
    });
  });
  
  document.getElementById("toggleTheme").addEventListener("click", toggleTheme);
  document.getElementById("toggleThemeDesktop").addEventListener("click", toggleTheme);

  // Load files
  let files = await discoverFiles();
  if (!files || !files.length) {
    document.getElementById("viewer").innerHTML = `
      <div class="error-message">
        <h3>No files found</h3>
        <p>Please ensure you have files in the <code>/contents/</code> directory of your repo.</p>
      </div>`;
    return;
  }

  const tree = buildTree(files);
  buildSidebar(tree);
  setupSearch(tree);

  // Load content based on URL hash
  if (location.hash) {
    const path = decodeURIComponent(location.hash.substring(1));
    
    // Find the file with this path
    const allFiles = flattenTree(tree);
    const file = allFiles.find(f => f.path === `contents/${path}`);
    
    if (file) {
      const li = document.querySelector(`li.file[data-path="${file.path}"]`);
      if (li) {
        // Small delay to ensure DOM is ready
        setTimeout(() => loadContent(file.url, file.path, li), 100);
      }
    }
  }
}

// Handle resize events for responsive behavior
let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    // Re-render PDF if currently viewing one
    if (document.querySelector('.pdf-container') && currentActive) {
      const url = currentActive.dataset.url;
      const path = currentActive.dataset.path;
      loadContent(url, path, currentActive);
    }
  }, 250);
});

document.addEventListener("DOMContentLoaded", init);