import React, { createContext, useState } from "react";

export const StoreContext = createContext();

export const StoreProvider = ({ children }) => {
    const [productsCache, setProductsCache] = useState([]);
    const [videosCache, setVideosCache] = useState([]);
    const [bannersCache, setBannersCache] = useState({});
    const [categoriesCache, setCategoriesCache] = useState([]);
    const [lastFetchTime, setLastFetchTime] = useState(0);

    return (
        <StoreContext.Provider value={{
            productsCache,
            setProductsCache,
            videosCache,
            setVideosCache,
            bannersCache,
            setBannersCache,
            categoriesCache,
            setCategoriesCache,
            lastFetchTime,
            setLastFetchTime,
        }}>
            {children}
        </StoreContext.Provider>
    );
};
