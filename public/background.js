/**
 * BACKGROUND SERVICE WORKER
 * This script runs constantly in the background of the browser, completely independent of the web pages you visit.
 * Its main job is to listen for messages from `content.js` (like when you click "Save to LeetNote" on a website)
 * and safely save that data into Chrome's Local Storage.
 */

// Listen for messages being sent from other parts of the extension (like content.js)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // Check if the incoming message is a request to save a new note
    if (request.action === "saveNote") {
        // Extract the information sent from the webpage widget
        const { text, url, difficulty, title, tags, fullDescription, code } = request.data;
        
        let markdownNote = text || '';
        let extractedTags = [];
        
        // If we received rich scraped data from LeetCode
        if (title && !text) {
            markdownNote = `### ${title}\n\n`;
            if (tags && tags.length > 0) {
                // Format tags safely without spaces
                extractedTags = tags.map(t => `#${t.replace(/\s+/g, '')}`);
            }
            // We no longer save the massive problem description and code into the popup UI.
            // It is kept purely in the Sidebar for preview and AI context!
        }
        
        console.log("Background: Received difficulty:", difficulty); // DEBUG

        // Retrieve existing notes (tasks) and folders from Chrome's local database
        chrome.storage.local.get(['tasks', 'folders'], (result) => {
            let tasks = result.tasks || []; // If no tasks exist yet, start with an empty array
            let folders = result.folders || []; // Start with empty array if no folders
            console.log("Background: Folders in storage:", folders); // DEBUG

            let assignedFolderId = null;

            // If the website widget detected a difficulty (e.g. 'Easy', 'Medium'), 
            // try to automatically assign this note to a folder with the same name.
            if (difficulty) {
                // Ensure names are trimmed (no extra spaces) and compared in lowercase so 'Easy' matches 'easy'
                const matchingFolder = folders.find(
                    f => f.name.trim().toLowerCase() === difficulty.trim().toLowerCase()
                );

                // If we found a matching folder, save its unique ID so the note gets assigned to it
                if (matchingFolder) {
                    assignedFolderId = matchingFolder.id;
                    console.log("Background: Match found! Folder ID:", assignedFolderId); // DEBUG
                } else {
                    console.log("Background: No folder match found for", difficulty); // DEBUG
                }
            }

            // Construct the final note object to be saved in the database
            const newTask = {
                id: Date.now(), // Generate a unique ID based on the current timestamp
                text: markdownNote, // The actual content of the note
                tags: extractedTags, // The beautifully formatted tag array
                context: { title: title || text, url: url }, // Attach the website's URL and Title so the user can click back to it later
                folderId: assignedFolderId // Assign it to the auto-detected folder (or null if none found)
            };

            // Add the new note to the list of existing notes
            tasks.push(newTask);

            // Save the updated list back into Chrome's local storage
            chrome.storage.local.set({ tasks: tasks });
        });
    }
});