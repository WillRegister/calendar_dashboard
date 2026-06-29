from google import genai
import os
from app.services.gemini_tools import TOOLS_LIST

class GeminiService:
    def __init__(self, api_key=None):
        self._api_key = api_key
        self._client = None
        self.model_name = "gemini-2.0-flash"

    @property
    def client(self):
        if self._client is None:
            key = self._api_key or os.environ.get("GOOGLE_API_KEY")
            if not key:
                return None
            try:
                self._client = genai.Client(api_key=key)
            except Exception as e:
                print(f"Failed to init Gemini Client: {e}")
        return self._client

    def chat(self, message, history=[]):
        """
        Sends a message to Gemini using a chat session that supports automatic function calling.
        """
        c = self.client
        if not c:
            return "Error: Gemini API Key not found. Please check your .env file."
        
        try:
            # Convert history to SDK format
            chat_history = []
            for h in history:
                role = h.get('role', 'user')
                parts = h.get('parts', [])
                if parts and isinstance(parts[0], str):
                    chat_history.append({"role": role, "parts": [{"text": parts[0]}]})
                else:
                    chat_history.append(h)

            # Start a chat session with tools enabled
            chat = c.chats.create(
                model=self.model_name,
                history=chat_history,
                config=genai.types.GenerateContentConfig(
                    tools=TOOLS_LIST,
                    automatic_function_calling=genai.types.AutomaticFunctionCallingConfig(disable=False)
                )
            )

            response = chat.send_message(message)
            return response.text
        except Exception as e:
            print(f"Gemini Tool Error: {e}")
            try:
                response = c.models.generate_content(
                    model=self.model_name,
                    contents=message
                )
                return response.text
            except Exception as e2:
                return f"Gemini Error: {str(e2)}"

    def generate_with_intent(self, prompt):
        """
        One-off generation for specific tasks.
        """
        c = self.client
        if not c:
            return "Error: Gemini API Key not configured."
        try:
            response = c.models.generate_content(
                model=self.model_name,
                contents=prompt
            )
            return response.text
        except Exception as e:
            return f"Gemini Error: {str(e)}"

# Singleton instance
gemini_service = GeminiService()
